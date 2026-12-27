// Where mana comes from and where it goes. docs/state.md has the order.
#include "interface/hints.h"
#include "interface/interface.h"
#include "people/people.h"
#include "spells/spells.h"
#include "tribes/tribes.h"

constexpr u32 low_mana_hint = 0x800000;
constexpr i32 low_mana_text = 0x25d;
constexpr u32 wasted_mana_hint = 0x4000000;
constexpr i32 wasted_mana_text = 0x4a3;

constexpr i32 usual_release = 1500;
constexpr i32 shortest_release = 24, longest_release = 240;  // turns
constexpr i32 most_given_back = 100;                         // by a school in one turn
constexpr i32 slow_training = 33;                            // a school that gets less than this shows it

// 0041a4f0
GAME_FUNCTION void add_mana(Tribe *tribe, i32 amount) { tribe->mana_available += amount; }

// 0041a500
GAME_FUNCTION void add_slow_mana(TribeId tribe, i32 amount) {
  tribe_of(tribe).mana_pending += amount;
  tribe_of(tribe).mana_release_delay = has(SessionFlag::network_game) ? 50 : 1000;
}

// 0041af80
GAME_FUNCTION void person_mana(const Object *person, i32 *mana) {
  const PersonPart &part = person->as_person;
  const bool is_indoors = person->has(Flag2::indoors);
  bool is_busy = is_indoors || part.order_state != 0;
  switch (person->person_model) {
    case PersonModel::shaman: *mana = i16(type_of_person(*person).mana); return;
    case PersonModel::brave: *mana = is_busy ? mana_busy_braves : mana_idle_braves; return;
    case PersonModel::preacher:
      // While he preaches and has no listeners yet he counts as idle
      if (is_busy && !is_indoors && has_sermon_order(person) && !part.has(Assignment::has_listeners)) is_busy = false;
      [[fallthrough]];
    case PersonModel::warrior:
    case PersonModel::spy:
    case PersonModel::firewarrior: *mana = is_busy ? mana_busy_specials : mana_idle_specials; return;
    default: *mana = 0; return;
  }
}

static bool is_school(const Object &building) { return type_of_building(building).has(BuildingTypeFlag::school); }

// 0041ae60
GAME_FUNCTION i32 stored_training_mana(const Tribe *tribe) {
  i32 mana = 0;
  for (const Object *building = tribe->buildings; building; building = building->next_in_list)
    if (is_school(*building)) mana += building->as_building.stored_mana;
  return mana;
}

// 0041b0c0
GAME_FUNCTION void training_cost(const Object *building, i32 *cost, i32 model, i32 count) {
  const Tribe &tribe = tribe_of(building->tribe);
  const i32 people = i16(tribe.counts.people_by_model[model]);   // with a sign in the original
  const i32 band = people > 20 ? 5 : limited(people / 4, 0, 4);  // the last but one is for 16 to 20 people
  const PersonType &type = person_types[model];
  const i32 mana = tribe.player_type == PlayerType::human ? type.train_mana_human : type.train_mana_computer;
  *cost = share_of_256(training_cost_bands[band] * mana, count);
}

/** Whether this tribe knows a spell of the game. */
static bool knows(i32 tribe, i32 spell) {
  return spell_table[spell].kind != SpellKind::unavailable && game_state.profiles[tribe].spells >> spell & 1;
}

// 0041ad70
GAME_FUNCTION void count_charging_spells(TribeId tribe, i32 *charging, i32 *paused, i32 *dearest) {
  const i32 number = i32(tribe);
  i32 charging_count = 0, paused_count = 0, dearest_spell = 0, highest_cost = 0;
  for (i32 spell = 1; spell < charging_spells; spell++) {
    if (!knows(number, spell) || !spell_can_charge(spell)) continue;
    const u32 most = spell_stock_cap(spell);
    if (u8(get_spell_stock(number, spell)) >= most) continue;
    if (!spell_is_unpaused(number, spell)) {
      paused_count++;
      continue;
    }
    charging_count++;
    if (spell_table[spell].cost <= highest_cost) continue;
    highest_cost = spell_table[spell].cost;
    dearest_spell = spell;
  }
  if (charging) *charging = charging_count;
  if (paused) *paused = paused_count;
  if (dearest) *dearest = dearest_spell;
}

static void add_up_progress(Tribe &tribe) {
  tribe.spell_progress_total = 0;
  for (i32 spell = 1; spell < charging_spells; spell++)
    if (knows(tribe.index, spell)) tribe.spell_progress_total += tribe.spell_progress[spell];
}

// 0041aeb0
GAME_FUNCTION void fill_spells(Tribe *tribe) {
  if (tribe->player_type == PlayerType::computer) {
    tribe->mana = max_mana;
    return;
  }
  for (i32 spell = 1; spell < charging_spells; spell++) {
    if (!knows(tribe->index, spell)) continue;
    tribe->spell_progress[spell] = 0;
    set_spell_stock(tribe->index, spell, spell_stock_cap(spell));
  }
  add_up_progress(*tribe);
}

/** Some of the slow store, once its wait is over. */
static void release_slow_mana(Tribe &tribe) {
  if (tribe.mana_release_delay != 0) {
    tribe.mana_release_delay--;
    return;
  }
  if (tribe.mana_pending == 0) return;
  if (tribe.mana_release_rate == 0) {
    const i32 turns = tribe.mana_pending / usual_release;
    if (turns < shortest_release) tribe.mana_release_rate = larger(i16(tribe.mana_pending / shortest_release), 1);
    else if (turns <= longest_release) tribe.mana_release_rate = usual_release;
    else tribe.mana_release_rate = tribe.mana_pending / longest_release;
  }
  const i32 paid = smaller(tribe.mana_release_rate, tribe.mana_pending);
  tribe.mana_available += paid;
  tribe.mana_pending -= paid;
  if (tribe.mana_pending == 0) tribe.mana_release_rate = 0;
}

/** The schools that train now. `growth` of each holds the number of the next one. */
struct TrainingSchools {
  ObjectId first = ObjectId::none;
  i32 count = 0;
};

static Object *next_school(const Object &school) { return find(ObjectId(school.as_building.growth)); }

/** The others give back what they have. */
static TrainingSchools list_schools(Tribe &tribe) {
  TrainingSchools schools;
  for (Object *building = tribe.buildings; building; building = building->next_in_list) {
    if (!is_school(*building)) continue;
    building->clear(Flag3::low);
    BuildingPart &part = building->as_building;
    if (part.has(BuildingFlag::trains)) {
      part.growth = u16(schools.first);
      schools.first = building->id;
      schools.count++;
    } else {
      const i32 returned = smaller(part.stored_mana, most_given_back);
      tribe.mana_available += returned;
      part.stored_mana -= returned;
    }
  }
  return schools;
}

/** At most 1/32 of the price in one turn. */
static void give_to_school(Tribe &tribe, Object &school, i32 share) {
  BuildingPart &part = school.as_building;
  const i32 missing = part.training_cost - part.stored_mana;
  const i32 most = smaller(share, part.training_cost >> 5);
  if (most <= missing && most < slow_training) school.set(Flag3::low);
  const i32 given = smaller(most, missing);
  part.stored_mana += given;
  tribe.mana_available -= given;
}

/** A tribe with debts takes it from its schools. */
static void take_from_school(Tribe &tribe, Object &school, i32 share) {
  const i32 taken = smaller(share, school.as_building.stored_mana);
  school.as_building.stored_mana -= taken;
  tribe.mana_available += taken;
}

/** Half of the mana, split evenly. */
static void pay_schools(Tribe &tribe, const TrainingSchools &schools, i32 mana) {
  const i32 share = mana / schools.count;
  if (share == 0) return;
  for (Object *school = find(schools.first); school; school = next_school(*school)) {
    if (share > 0) give_to_school(tribe, *school, share);
    else take_from_school(tribe, *school, -share);
  }
}

static bool is_full(const Object &school) { return school.as_building.stored_mana >= school.as_building.training_cost; }

/** All that is left goes to the schools that are not full. Returns how many there are. */
static i32 pay_rest_to_schools(Tribe &tribe, const TrainingSchools &schools) {
  if (schools.count == 0) return 0;
  i32 count = 0;
  for (const Object *school = find(schools.first); school; school = next_school(*school))
    if (!is_full(*school)) count++;
  if (count == 0) return 0;
  const i32 share = tribe.mana_available / count;
  if (share < 1) return count;
  for (Object *school = find(schools.first); school; school = next_school(*school))
    if (!is_full(*school)) give_to_school(tribe, *school, share);
  return count;
}

static bool is_players(const Tribe &tribe) { return &tribe == &tribe_of(player_tribe); }

/** What the tribe would need in each payment to charge the dearest spell in its ideal time. */
static void estimate_need(Tribe &tribe, i32 for_schools) {
  i32 charging, dearest;
  count_charging_spells(TribeId(tribe.index), &charging, nullptr, &dearest);
  if (charging == 0 || dearest == 0 || spell_table[dearest].ideal_seconds == 0) return;
  const i32 payments = turns_per_second * i16(spell_table[dearest].ideal_seconds) / i32(mana_turn_mask + 1);
  const i32 need = payments == 0 ? 0 : spell_table[dearest].cost * charging / payments + for_schools;
  tribe.mana_rate_estimated = need;
  if (!has(LoadFlag::tutorial) && is_players(tribe) && tribe.mana_rate_previous <= share_of_256(need, 38) &&
      game_state.turn >= 1440)
    show_hint(low_mana_hint, low_mana_text);
}

static bool has_progress(const Tribe &tribe, i32 spell) {
  return knows(tribe.index, spell) && tribe.spell_progress[spell] > 0;
}

/** Take a debt from the spells that charge, the same from each. When one has too little, begin again. */
static void pay_debt(Tribe &tribe) {
  tribe.mana_available = -tribe.mana_available;
  bool goes_on = true;
  while (goes_on) {
    goes_on = false;
    i32 count = 0;
    for (i32 spell = 1; spell < charging_spells; spell++)
      if (has_progress(tribe, spell)) count++;
    if (count == 0 || count >= tribe.mana_available) return;
    const i32 share = tribe.mana_available / count;
    for (i32 spell = 1; spell < charging_spells; spell++) {
      if (!has_progress(tribe, spell)) continue;
      const i32 paid = smaller(share, tribe.spell_progress[spell]);
      if (paid < share) goes_on = true;
      tribe.spell_progress[spell] -= paid;
      tribe.mana_available -= paid;
    }
  }
}

/** Add mana to a spell. Whatever is too much when its store is full comes back. Returns whether that was so. */
static bool charge(Tribe &tribe, i32 spell, i32 share) {
  const i32 number = tribe.index;
  i32 &progress = tribe.spell_progress[spell];
  const i32 most = spell_stock_cap(spell);
  i32 shots = u8(get_spell_stock(number, spell));
  if (shots >= most) return false;
  progress += share;
  tribe.mana_available -= share;
  bool has_new_shot = false;
  while (shots < most && progress >= spell_table[spell].cost) {
    add_to_spell_stock(spell, number, 1);
    has_new_shot = true;
    progress -= spell_table[spell].cost;
    shots = u8(get_spell_stock(number, spell));
  }
  if (!has_new_shot || shots < most) return false;
  tribe.mana_available += progress;
  progress = 0;
  return true;
}

/** Without a spell that charges the rest goes to the schools, and what they do not take is lost. */
static void use_up_rest(Tribe &tribe, const TrainingSchools &schools, i32 paused_spells) {
  const i32 open_schools = pay_rest_to_schools(tribe, schools);
  tribe.mana_available = 0;
  if (!is_players(tribe) || open_schools > 0 || paused_spells < 1) return;
  set(SessionFlag2::wastes_mana);
  if (!mana_hint_allowed()) return;
  set(LevelFlag::mana_hint_shown);
  show_hint(wasted_mana_hint, wasted_mana_text);
}

/** Split the mana evenly over all spells that charge. When one is full, begin again with what it gives back. */
static void pay_spells(Tribe &tribe, const TrainingSchools &schools) {
  bool goes_on = true;
  while (goes_on) {
    goes_on = false;
    i32 charging, paused;
    count_charging_spells(TribeId(tribe.index), &charging, &paused, nullptr);
    if (charging == 0) return use_up_rest(tribe, schools, paused);
    if (charging >= tribe.mana_available) return;
    const i32 share = tribe.mana_available / charging;
    for (i32 spell = 1; spell < charging_spells; spell++) {
      if (!knows(tribe.index, spell)) continue;
      if (spell_table[spell].kind == SpellKind::special && !game_state.has(GameFlag::special_spells_charge)) continue;
      if (spell_is_unpaused(tribe.index, spell) && charge(tribe, spell, share)) goes_on = true;
    }
  }
}

// 0041a590
GAME_FUNCTION void distribute_mana(Tribe *tribe) {
  if (is_players(*tribe)) clear(SessionFlag2::wastes_mana);
  release_slow_mana(*tribe);
  if (tribe->mana_available == 0) return;

  const TrainingSchools schools = list_schools(*tribe);
  const i32 for_schools = schools.count == 0 ? 0 : share_of_256(tribe->mana_available, 128);
  if (schools.count != 0) pay_schools(*tribe, schools, for_schools);

  if (tribe->player_type == PlayerType::computer) {
    tribe->mana = smaller(larger(tribe->mana + tribe->mana_available, 0), max_mana);
  } else {
    estimate_need(*tribe, for_schools);
    if (tribe->mana_available > 0) pay_spells(*tribe, schools);
    else if (tribe->mana_available < 0) pay_debt(*tribe);
    add_up_progress(*tribe);
  }
  tribe->mana_available = 0;
}

// 0041a550
GAME_FUNCTION void distribute_all_mana() {
  for (Tribe &tribe : game_state.tribes)
    if (tribe.active && tribe.defeat_timer == 0) distribute_mana(&tribe);
}
