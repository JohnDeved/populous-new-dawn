// The searches themselves. Everybody with the same entrance shares one. It looks at one group of rings after
// the other, and then measures the routes to the blocks it has found.
#include "../world/world.h"
#include "wood.h"

/** After so many turns without a question a search ends. */
constexpr i32 most_idle_turns = 320;
constexpr i32 most_new_blocks = 128;

static WoodPlan &plan = game_state.wood;

static bool is_search(i32 number) { return number != -1 && plan.wood_searches[number].has(WoodFlag::used); }

/** Few searches at first; more route checks the more blocks wait for one. */
static void set_pace() {
  const i32 waiting = plan.wood_unchecked_count;
  plan.wood_expand_interval = 1;
  plan.wood_expands_per_round = 2;
  plan.wood_check_interval = waiting < 300 ? 3 : 1;
  plan.wood_checks_per_round = waiting < 500 ? 1 : waiting < 1000 ? 2 : 3;
}

static void stop_expanding(WoodSearch &search) {
  if (!search.has(WoodFlag::expanding)) return;
  search.clear(WoodFlag::expanding);
  if (plan.wood_expanding_count > 0) plan.wood_expanding_count--;
  set_pace();
}

static void count_unchecked(WoodSearch &search, i32 change) {
  search.unchecked_count += change;
  plan.wood_unchecked_count += change;
}

static void remove_candidate(WoodSearch &search, WoodCandidate &candidate) {
  if (!candidate.has(CandidateFlag::checked)) count_unchecked(search, -1);
  candidate.clear(CandidateFlag::used);
  if (candidate.previous) candidate.previous->next = candidate.next;
  else search.first = candidate.next;
  if (candidate.next) candidate.next->previous = candidate.previous;
  search.candidate_count--;
}

static WoodCandidate *find_free_candidate() {
  for (WoodCandidate &candidate : plan.wood_candidates)
    if (!candidate.has(CandidateFlag::used)) return &candidate;
  return nullptr;
}

/** Put a block into the list, sorted by cost. Returns its record: the old one if the block is there already. */
static WoodCandidate *add_candidate(WoodSearch &search, PackedCell cell, i16 cost) {
  WoodCandidate *before = nullptr;
  for (WoodCandidate *other = search.first; other; other = other->next) {
    if (other->cell == cell) return other;
    if (other->cost < cost) before = other;
  }
  WoodCandidate *const added = find_free_candidate();
  if (!added) return nullptr;
  added->flags = u8(CandidateFlag::used);
  added->cell = cell;
  added->cost = cost;
  added->previous = before;
  WoodCandidate *&link = before ? before->next : search.first;
  added->next = link;
  link = added;
  if (added->next) added->next->previous = added;
  search.candidate_count++;
  count_unchecked(search, 1);
  return added;
}

static void delete_search(WoodSearch &search) {
  stop_expanding(search);
  for (WoodCandidate *candidate = search.first; candidate; candidate = candidate->next)
    remove_candidate(search, *candidate);
  search.clear(WoodFlag::used);
  search.clear(WoodFlag::to_delete);
  plan.wood_search_count--;
}

/** The search for an entrance: the one that is remembered, or any other. -1 when there is none. */
static i32 find_search(i32 remembered, PackedCell entrance) {
  if (is_search(remembered) && plan.wood_searches[remembered].cell == entrance) return remembered;
  for (i32 number = 0; number < most_wood_searches; number++)
    if (is_search(number) && plan.wood_searches[number].cell == entrance) return number;
  return -1;
}

static i32 begin_search(PackedCell entrance, u16 angle) {
  for (i32 number = 0; number < most_wood_searches; number++) {
    if (is_search(number)) continue;
    WoodSearch &search = plan.wood_searches[number];
    search = {};
    search.steps = 5;
    search.cell = entrance;
    search.start_angle = angle;
    search.set(WoodFlag::used);
    search.set(WoodFlag::expanding);
    plan.wood_search_count++;
    plan.wood_expanding_count++;
    set_pace();
    return number;
  }
  return -1;
}

/** How far from its entrance a search looks. */
static i32 reach_of(const WoodSearch &search) { return wood_search_rings[search.steps - 1].last * cell_size; }

static PackedCell entrance_cell(PackedCell cell) { return unpacked(cell).corner().packed(); }

// 00493540
/** Whether no block waits for a route check. */
GAME_FUNCTION u8 wood_routes_checked(i8 search) {
  return search != -1 && plan.wood_searches[search].unchecked_count < 1;
}

// 00493560
/** Whether a search has found wood, or wood outside of the entrance's cell. */
GAME_FUNCTION u8 wood_available(i8 search, i8 outside) {
  if (search == -1) return false;
  return plan.wood_searches[search].has(outside ? WoodFlag::has_wood_outside : WoodFlag::has_wood);
}

// 004935a0
GAME_FUNCTION void keep_wood_search(i8 search) {
  if (search != -1) plan.wood_searches[search].idle_turns = 0;
}

// 004935c0
/** Find or begin the search for an entrance. `person` is the one whose way is measured. */
GAME_FUNCTION void refresh_wood_search(i8 *remembered, PackedCell entrance, u16 angle, const Object *person) {
  const PackedCell cell = entrance_cell(entrance);
  i32 number = find_search(*remembered, cell);
  if (number == -1) number = begin_search(cell, angle);
  if (number == -1) return;
  *remembered = number;
  WoodSearch &search = plan.wood_searches[number];
  search.tribe = person ? person->tribe : TribeId::nobody;
  search.person = person ? person->id : ObjectId::none;
}

// 00493770
GAME_FUNCTION void end_wood_search(i8 *remembered, PackedCell entrance) {
  const i32 number = find_search(*remembered, entrance_cell(entrance));
  if (number == -1) return;
  *remembered = -1;
  delete_search(plan.wood_searches[number]);
}

// 00493910
/** The best wood that somebody can get, for `person`. */
GAME_FUNCTION WoodAnswer query_wood_search(i32 number, Object **wood, const Object *person, u8 wait_until_done,
                                               u8 skip_entrance) {
  if (!is_search(number)) return WoodAnswer::no_search;
  WoodSearch &search = plan.wood_searches[number];
  search.idle_turns = 0;
  search.person = person->id;
  if (wait_until_done && search.has(WoodFlag::expanding)) return WoodAnswer::wait;
  for (WoodCandidate *candidate = search.first; candidate; candidate = candidate->next)
    if (!block_has_wood(candidate->cell, search.tribe)) remove_candidate(search, *candidate);
  update_wood_availability(&search);
  search.turns_since_query = 0;

  // First without the wood that other buildings need, then with it
  for (int tries = 0; tries < 2 && search.candidate_count != 0; tries++) {
    const bool skip_needed = tries == 0;
    for (WoodCandidate *candidate = search.first; candidate; candidate = candidate->next) {
      if (candidate->has(CandidateFlag::no_route)) continue;
      *wood = choose_wood_in_block(&search, candidate, skip_entrance, skip_needed);
      if (*wood) return WoodAnswer::found;
    }
  }
  return WoodAnswer::none;
}

// 00493a40
GAME_FUNCTION void reset_wood_searches() {
  __builtin_memset(&plan, 0, sizeof(plan));
  set_pace();
  for (WoodSearch &search : plan.wood_searches) search.steps = 5;
}

/** Let some of the searches look at their next rings, in turn. */
static void expand_searches() {
  const i32 first = plan.wood_expand_next;
  i32 number = 0;
  i32 left = plan.wood_expands_per_round;
  while (left != 0 && plan.wood_expanding_count > 0) {
    number = first;
    for (i32 seen = 0; left != 0 && plan.wood_expanding_count > 0 && seen < plan.wood_search_count; number++) {
      if (number >= most_wood_searches) number = 0;
      WoodSearch &search = plan.wood_searches[number];
      if (!search.has(WoodFlag::used)) continue;
      seen++;
      if (!search.has(WoodFlag::expanding)) continue;
      left--;
      expand_wood_search(&search);
    }
  }
  plan.wood_expand_next = number;
}

/** Returns whether one of the searches has been idle for too long. */
static bool age_searches() {
  bool has_old = false;
  i32 seen = 0;
  for (WoodSearch *search = plan.wood_searches; seen < plan.wood_search_count; search++) {
    if (!search->has(WoodFlag::used)) continue;
    seen++;
    search->turns_since_query++;
    if (!find_living(search->person)) search->person = ObjectId::none;
    if (++search->idle_turns <= most_idle_turns) continue;
    search->set(WoodFlag::to_delete);
    has_old = true;
  }
  return has_old;
}

// 00493af0
GAME_FUNCTION void step_wood_searches() {
  if (plan.wood_search_count <= 0) return;
  if (--plan.wood_expand_wait < 1) {
    expand_searches();
    plan.wood_expand_wait = plan.wood_expand_interval;
  }
  if (--plan.wood_check_wait < 1) {
    plan.wood_check_next = check_wood_routes(plan.wood_check_next, plan.wood_checks_per_round);
    plan.wood_check_wait = plan.wood_check_interval;
  }
  if (!age_searches()) return;
  for (WoodSearch &search : plan.wood_searches)
    if (search.has(WoodFlag::to_delete)) delete_search(search);
}

// 00493fa0
/** Look at the next rings around the entrance, and note the blocks with wood. */
GAME_FUNCTION void expand_wood_search(WoodSearch *search) {
  const HalfCell entrance = unpacked(search->cell);
  const WoodRings rings = wood_search_rings[search->step];
  PackedCell blocks[most_new_blocks];
  i32 count = 0;
  const u8 cells = start_cell_search(SearchType::rings, search->start_angle, rings.first, rings.last);
  if (cells != 0) {
    i32 x, y;
    while (count < most_new_blocks && next_search_cell(cells, &x, &y)) {
      const HalfCell place = entrance.moved(2 * x, 2 * y);
      if (!find_wood(cell_at(place), search->tribe)) continue;
      const PackedCell block = place.block().packed();
      bool is_new = true;
      for (i32 i = 0; i < count; i++)
        if (blocks[i] == block) is_new = false;
      if (is_new) blocks[count++] = block;
    }
    end_cell_search(cells);
  }
  for (i32 i = 0; i < count; i++) add_candidate(*search, blocks[i], rough_distance(unpacked(blocks[i]), entrance));
  search->step++;
  if (search->step >= search->steps) stop_expanding(*search);
}

/** Measure the route to the next block that waits for it. Returns whether that changed its cost. */
static bool check_candidate(WoodSearch &search, WoodCandidate &candidate) {
  const i16 estimate = candidate.cost;
  const WoodRoute route =
      measure_wood_route(search.cell, candidate.cell, find(search.person), &candidate.cost, search.tribe);
  if (route != WoodRoute::free) candidate.set(CandidateFlag::no_route);
  const bool has_changed = route == WoodRoute::free && candidate.cost != estimate;
  if (has_changed) candidate.set(CandidateFlag::sort_again);
  candidate.set(CandidateFlag::checked);
  count_unchecked(search, -1);
  update_wood_availability(&search);
  return has_changed;
}

/** Take the block out of the list, and put it in again at the place of its new cost. */
static void sort_candidate(WoodSearch &search) {
  WoodCandidate *candidate = search.first;
  while (candidate && !candidate->has(CandidateFlag::sort_again)) candidate = candidate->next;
  if (!candidate) return;
  const u8 flags = candidate->flags & ~u8(CandidateFlag::sort_again);
  remove_candidate(search, *candidate);
  WoodCandidate *const again = add_candidate(search, candidate->cell, candidate->cost);
  count_unchecked(search, -1);
  again->flags = flags;
}

// 00494a20
/** Check `left` routes, from search number `next` on. Returns where to go on the next time. */
GAME_FUNCTION i32 check_wood_routes(i32 next, i32 left) {
  i32 number = 0;
  while (left != 0 && plan.wood_unchecked_count > 0) {
    number = next;
    for (i32 seen = 0; plan.wood_unchecked_count > 0 && seen < plan.wood_search_count; number++) {
      if (number >= most_wood_searches) number = 0;
      WoodSearch &search = plan.wood_searches[number];
      if (!search.has(WoodFlag::used)) continue;
      seen++;
      if (search.person == ObjectId::none) {
        // Nobody to ask the way for. This counts as a check too
        if (--left == 0) return number + 1;
        continue;
      }
      WoodCandidate *candidate = search.first;
      while (candidate && candidate->has(CandidateFlag::checked)) candidate = candidate->next;
      if (!candidate || search.unchecked_count < 1) continue;
      left--;
      if (check_candidate(search, *candidate)) sort_candidate(search);
      if (left == 0) return number;
    }
  }
  return number;
}

// 00494f50
/** Tell all searches in reach about new wood. */
GAME_FUNCTION void add_wood_to_searches(const Object *wood) {
  const MapPoint point = wood->position.point();
  const HalfCell place = point.half_cell();
  i32 seen = 0;
  for (WoodSearch *search = plan.wood_searches; seen < plan.wood_search_count; search++) {
    if (!search->has(WoodFlag::used)) continue;
    seen++;
    if (!is_known_to(search->tribe, cell_at(place))) continue;
    const HalfCell entrance = unpacked(search->cell);
    const MapPoint middle = centre_of_cell(entrance);
    if (calc_distance_toroidal(&middle, &point) >= reach_of(*search)) continue;
    add_candidate(*search, place.block().packed(), rough_distance(place.block(), entrance));
  }
}

static void forget_routes(WoodSearch &search) {
  for (WoodCandidate *candidate = search.first; candidate; candidate = candidate->next) {
    if (candidate->has(CandidateFlag::checked)) {
      candidate->clear(CandidateFlag::checked);
      count_unchecked(search, 1);
    }
    candidate->clear(CandidateFlag::no_route);
  }
}

// 004951b0
/** The ground has changed, so the searches near it check their routes again. */
GAME_FUNCTION void invalidate_wood_routes(PackedCell cell, i16 radius) {
  if (plan.wood_search_count <= 0 || radius < 2) return;
  // Around a large change the original asks at four points: two corners, the middle and one far to the -x side.
  // For a small change the middle is enough
  const HalfCell middle = unpacked(cell).corner();
  const HalfCell points[4] = {middle.moved(-2 * radius, 2 * radius), middle.moved(2 * radius, 2 * radius), middle,
                              middle.moved(-4 * radius, 0)};
  const i32 first = radius < 7 ? 2 : 0, last = radius < 7 ? 2 : 3;
  i32 seen = 0;
  for (WoodSearch *search = plan.wood_searches; seen < plan.wood_search_count; search++) {
    if (!search->has(WoodFlag::used)) continue;
    seen++;
    const MapPoint entrance = centre_of_cell(unpacked(search->cell));
    for (i32 i = first; i <= last; i++) {
      const MapPoint point = corner_of_cell(points[i]);
      if (calc_distance_toroidal(&entrance, &point) >= reach_of(*search)) continue;
      forget_routes(*search);
      break;
    }
  }
}

static bool has_wood_outside(const WoodSearch &search, HalfCell block) {
  for (int i = 0; i < 4; i++) {
    const HalfCell place = cell_of_block(block, i);
    if (place.packed() != search.cell && find_wood(cell_at(place), search.tribe)) return true;
  }
  return false;
}

// 00495390
/** Note whether there is wood, and whether some of it lies outside of the entrance's cell. */
GAME_FUNCTION void update_wood_availability(WoodSearch *search) {
  search->clear(WoodFlag::has_wood);
  search->clear(WoodFlag::has_wood_outside);
  const HalfCell entrance_block = unpacked(search->cell).block();
  for (const WoodCandidate *candidate = search->first; candidate; candidate = candidate->next) {
    if (candidate->has(CandidateFlag::no_route)) continue;
    search->set(WoodFlag::has_wood);
    const HalfCell block = unpacked(candidate->cell);
    if (block.is_at(entrance_block) && !has_wood_outside(*search, block)) continue;
    search->set(WoodFlag::has_wood_outside);
    return;
  }
}

/** Between a link and the number of the record, counted from 1. */
static void convert(WoodCandidate *&link, bool to_number) {
  if (!link) return;
  if (to_number) link = reinterpret_cast<WoodCandidate *>(link - plan.wood_candidates + 1);
  else link = &plan.wood_candidates[reinterpret_cast<uintptr_t>(link) - 1];
}

// 00494930
/** In a saved file the links are numbers. */
GAME_FUNCTION void convert_wood_links(i8 to_numbers) {
  if (to_numbers != 0 && to_numbers != 1) return;
  for (WoodCandidate &candidate : plan.wood_candidates) {
    convert(candidate.previous, to_numbers);
    convert(candidate.next, to_numbers);
  }
  for (WoodSearch &search : plan.wood_searches) convert(search.first, to_numbers);
}
