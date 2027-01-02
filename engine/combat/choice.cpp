// Whom somebody attacks who has the order to attack an area.
#include "buildings/buildings.h"
#include "combat/targets.h"
#include "world/world.h"

constexpr int most_targets = 64;
/** In a crowd, for who looks from the middle outward. Those near the middle come first, so he need not look at all. */
constexpr int enough_targets = 20;

/** What he has found around him, in the order of the cells. The search ends when the list is full. */
struct Targets {
  Object *found[most_targets];
  int count = 0;
  const int most;

  explicit Targets(int most) : most(most) {}

  bool is_full() const { return count >= most; }
  void add(Object &target) { found[count++] = &target; }
  bool has(const Object &target) const {
    for (int i = 0; i < count; i++)
      if (found[i] == &target) return true;
    return false;
  }
};

/**
 * The original sorts all targets by their distance, and then goes through them. In a crowd that takes longer than all
 * else in a fight. But he only wants one: the first of the best kind, and of two that are as good the one found first.
 */
struct Best {
  Object *target = nullptr;
  u32 rank = 0;
  u32 distance = 0;

  void look_at(Object &other, u32 its_rank, u32 its_distance) {
    if (target && (its_rank > rank || (its_rank == rank && its_distance >= distance))) return;
    target = &other;
    rank = its_rank;
    distance = its_distance;
  }
};

/** Enough others have chosen it already. Those who shoot count for themselves. */
static bool is_reserved_for(const Object &person, const Object &target) {
  return target.has(type_of_person(person).has(PersonTypeFlag::reloads) ? Flag4::reserved_by_shooter : Flag4::reserved);
}

static bool is_for_all_enemies(const Order &order, OrderBit flag) {
  return order.is(OrderCommand::attack_area) || order.has(flag);
}

static u32 distance_between(const Object &a, const Object &b) {
  return calc_distance_toroidal(a.position.own_point(), b.position.own_point());
}

/** Computer tribes leave walls alone. */
static bool is_ignored(const Object &building, const Object &person) {
  return building.kind == Kind::building && building.building_model == BuildingModel::wall &&
         tribe_of(person.tribe).player_type == PlayerType::computer;
}

/** In a crowd, if the area is a square with a cell in its middle, as for all who attack by themselves. */
static bool goes_outward(const Order &order) {
  const u8 across = order.b & 0xff, up = order.b >> 8;
  return has(SessionFlag2::crowd) && across == up && across % 2 == 0;
}

static int targets_for(const Order &order) { return goes_outward(order) ? enough_targets : most_targets; }

/**
 * The area of an order, cell by cell: so many half cells across and up, around its cell. In a crowd it can go
 * from the middle outward.
 */
template <class Visit>
static void each_cell(const Order &order, const Targets &targets, Visit visit) {
  const PackedCell middle = PackedCell(order.a);
  const u8 across = order.b & 0xff, up = order.b >> 8;
  const HalfCell first = unpacked(middle).moved(-across, -up);
  const bool is_spiral = goes_outward(order);
  const i32 columns = across + 1, cells = columns * (up + 1);
  for (i32 number = 0; number < cells && !targets.is_full(); number++) {
    HalfCell place = first.moved(2 * (number % columns), 2 * (number / columns));
    if (is_spiral)
      place = unpacked(number == 0 ? middle : spiral_cell(middle, number - 1, SpiralStart::minus_x_plus_y));
    visit(cell_at(place));
  }
}

// Who fights with his hands

/** Somebody who can be drawn into a fight: he is in none yet, and only meets somebody at the most. */
static bool can_be_fought(const Object &person, const Object &other) {
  if (other.has(Flag2::indoors)) return false;
  const PersonPart &part = other.as_person;
  if (part.fight != ObjectId::none && find(part.fight)->helper_model != HelperModel::melee_encounter) return false;
  if (part.vehicle != ObjectId::none || other.person_state == PersonState::listening) return false;
  if (person_state_types[other.state].has(PersonStateFlag::no_target)) return false;
  return may_attack(person, other) && !other.has(Flag4::above_ground);
}

static void find_people(const Object &person, const Cell &cell, Targets &targets) {
  for (Object *other = first_in(cell); other && !targets.is_full(); other = next_in_cell(*other))
    if (other->is(HelperModel::fight) || (other->kind == Kind::person && can_be_fought(person, *other)))
      targets.add(*other);
}

static void find_building(const Object &person, const Cell &cell, Targets &targets) {
  if (targets.is_full() || is_friend(person.tribe, cell.site_owner())) return;
  const bool stands = cell.has(CellFlag::building);
  if (!stands && !cell.has(CellFlag::plan)) return;
  Object &building = *find(cell.building_id());
  if (!stands && !may_attack_plan(&building, &person)) return;
  if (!targets.has(building) && !is_ignored(building, person)) targets.add(building);
}

/** One more is on his way to a fight. A strong man in its middle needs more against him. */
static void join(Object &fight) {
  const Object *const centre = find_living(fight.as_fight.centre);
  if (!centre) return;
  const i32 brave = person_types[u8(PersonModel::brave)].fight_damage;
  if (fight.reaction_timer < type_of_person(*centre).fight_damage / brave + 4) {
    fight.reaction_duration = 32;
    fight.reaction_timer++;
  } else {
    fight.set(Flag4::reserved);
  }
}

/** What he chooses between: a fight with a free place comes before people, and these before buildings and plans. */
enum class Target : u8 { nothing, fight, person, building, plan };

static Target kind_of(const Object &target) {
  switch (target.kind) {
    case Kind::person: return Target::person;
    case Kind::building: return Target::building;
    case Kind::plan: return Target::plan;
    case Kind::helper: return Target::fight;
    default: return Target::nothing;
  }
}

// 0051c4c0
HOOKABLE u16 select_combat_target(Object *person, const Order *order, u8 *kind) {
  *kind = u8(Target::nothing);
  const bool with_buildings = is_for_all_enemies(*order, OrderBit::may_attack_buildings);
  Targets targets(targets_for(*order));
  each_cell(*order, targets, [&](const Cell &cell) {
    find_people(*person, cell, targets);
    if (with_buildings) find_building(*person, cell, targets);
  });

  u32 distances[most_targets], nearest = ~0u;
  for (int i = 0; i < targets.count; i++) {
    distances[i] = distance_between(*person, *targets.found[i]);
    if (distances[i] < nearest) nearest = distances[i];
  }
  // First of those that are not reserved, then of all. The same for fights without a free place
  Best free, any, full_free, full_any;
  for (int i = 0; i < targets.count; i++) {
    Object &target = *targets.found[i];
    const bool is_reserved = is_reserved_for(*person, target);
    const Target what = kind_of(target);
    // The cell of a building names something else. That should not be
    if (what == Target::nothing) continue;
    if (what == Target::fight && !available_fight_slot(&target, person)) {
      if (!is_reserved) full_free.look_at(target, 0, distances[i]);
      full_any.look_at(target, 0, distances[i]);
      continue;
    }
    // Two cells are as good as none. So far apart only the kind counts
    const u32 rank = ((distances[i] - nearest) >> 9) * 8 + u8(what);
    if (!is_reserved) free.look_at(target, rank, distances[i]);
    any.look_at(target, rank, distances[i]);
  }

  Object *chosen = free.target ? free.target : any.target;
  Target what = chosen ? kind_of(*chosen) : Target::fight;
  if (!chosen) chosen = full_free.target;
  if (!chosen && is_for_all_enemies(*order, OrderBit::may_choose_full_fights)) chosen = full_any.target;
  if (!chosen) return 0;
  if (what == Target::fight) join(*chosen);
  else reserve_combat_target(chosen, person);
  *kind = u8(what);
  return u16(chosen->id);
}

// Who shoots: Firewarriors, and the Angel of Death, who strikes

constexpr u32 too_near = 1152;  // who is not farther away is shot at first

/** In this order he shoots at them, wherever they are. */
enum class Prey : u8 { angel = 1, shaman, firewarrior, boarding, passenger, person, building, plan };

static Prey prey_of(const Object &target) {
  if (target.kind == Kind::building) return Prey::building;
  if (target.kind != Kind::person) return Prey::plan;
  switch (target.person_model) {
    case PersonModel::angel: return Prey::angel;
    case PersonModel::shaman: return Prey::shaman;
    case PersonModel::firewarrior: return Prey::firewarrior;
    default: break;
  }
  if (target.as_person.vehicle == ObjectId::none) return Prey::person;
  return target.has(Flag4::boarding) ? Prey::boarding : Prey::passenger;
}

/** Who looks for a target, and what he can do. */
struct Shooter {
  const Object &self;
  bool shoots, is_angel, with_buildings;

  bool reaches(const Object &target) const { return !shoots || firewarrior_can_shoot(&self, &target, 0); }
};

static bool can_be_shot(const Shooter &shooter, const Object &person) {
  // The Angel gets people out of buildings
  if (person.has(Flag2::indoors))
    return shooter.is_angel && building_at_person(&person, i8(BuildingModel::guard_tower)) &&
           may_attack(shooter.self, person);
  return person.person_state != PersonState::listening && may_attack(shooter.self, person) && shooter.reaches(person);
}

static void find_building_to_shoot(const Shooter &shooter, const Cell &cell, Targets &targets) {
  if (targets.is_full() || is_friend(shooter.self.tribe, cell.site_owner())) return;
  const bool stands = cell.has(CellFlag::building);
  if (!stands && !(shooter.with_buildings && cell.has(CellFlag::plan))) return;
  Object &building = *find(cell.building_id());
  if (!stands && !may_attack_plan(&building, &shooter.self)) return;
  if (!shooter.reaches(building) || targets.has(building) || is_ignored(building, shooter.self)) return;
  // The Angel only wants those with people in them
  if (shooter.with_buildings || building.as_building.inside != 0) targets.add(building);
}

// 0051d0b0
HOOKABLE u16 select_firewarrior_target(Object *shooter, const Order *order, u8 *kind, u8 only_preferred) {
  *kind = u8(Target::nothing);
  const bool shoots = shooter->person_model == PersonModel::firewarrior;
  const Shooter who = {*shooter, shoots, shooter->person_model == PersonModel::angel,
                       shoots && is_for_all_enemies(*order, OrderBit::may_attack_buildings)};
  Targets targets(targets_for(*order));
  each_cell(*order, targets, [&](const Cell &cell) {
    for (Object *other = first_in(cell); other && !targets.is_full(); other = next_in_cell(*other))
      if (other->kind == Kind::person && can_be_shot(who, *other)) targets.add(*other);
    if (who.with_buildings || who.is_angel) find_building_to_shoot(who, cell, targets);
  });

  Best close, free, any;
  for (int i = 0; i < targets.count; i++) {
    Object &target = *targets.found[i];
    if (kind_of(target) == Target::nothing || target.kind == Kind::helper) continue;
    const u32 distance = distance_between(*shooter, target);
    if (target.kind == Kind::person && distance <= too_near) close.look_at(target, 0, distance);
    const Prey prey = prey_of(target);
    if (shoots && only_preferred & 1 && prey > Prey::firewarrior) continue;
    if (!is_reserved_for(*shooter, target)) free.look_at(target, u8(prey), distance);
    any.look_at(target, u8(prey), distance);
  }

  Object *const chosen = close.target ? close.target : free.target ? free.target : any.target;
  if (!chosen) return 0;
  *kind = u8(kind_of(*chosen));
  reserve_combat_target(chosen, shooter);
  return u16(chosen->id);
}

// 0051ff40
HOOKABLE void release_attack_reservation(Object *target) {
  target->clear(Flag4::reserved);
  if (target->reaction_timer != 0) target->reaction_timer--;
}
