// The path search for a person: what is tried in which order, and the answer as a route.
#include "paths/paths.h"
#include "tribes/tribes.h"
#include "vehicles/vehicles.h"

// 00422fa0
GAME_FUNCTION void clear_buffer_6513e0() { __builtin_memset(unknown_006513e0, 0, sizeof(unknown_006513e0)); }

/** Numbers of the search are not wrapped at the edge of the map. This keeps them above 0. */
constexpr i32 far_from_edge = 0x1400;

/** What to add to a goal: 0, or once round the world. The shorter way comes first. */
struct Ways {
  i32 first, second;
};

static Ways ways_round_world(i32 from, i32 to) {
  if (to > from + 128) return {-256, 0};
  if (from > to + 128) return {256, 0};
  if (from < to) return {0, -256};
  if (from > to) return {0, 256};
  return {0, 0};
}

static void set_wrap(int number, i32 x, i32 y) {
  path_wraps[number].x = x;
  path_wraps[number].y = y;
}

static void set_ends(const FoundRoute &ends, i32 wrap_x, i32 wrap_y) {
  person_path.start.x = ends.from.x + far_from_edge;
  person_path.start.y = ends.from.y + far_from_edge;
  person_path.start.in_vehicle = ends.from.in_vehicle;
  person_path.goal.x = ends.to.x + far_from_edge + wrap_x;
  person_path.goal.y = ends.to.y + far_from_edge + wrap_y;
  person_path.goal.in_vehicle = ends.to.in_vehicle;
}

// 00420dd0
GAME_FUNCTION void list_path_wraps(const FoundRoute *ends) {
  line_probe.cell = nullptr;
  path_followers[0].state = path_followers[1].state = FollowerState::idle;
  followers_parted = followers_met = false;
  set_ends(*ends, 0, 0);
  const Ways x = ways_round_world(ends->from.x, ends->to.x);
  const Ways y = ways_round_world(ends->from.y, ends->to.y);
  set_wrap(0, x.first, y.first);
  if (x.first != x.second && y.first != y.second) {
    set_wrap(1, x.second, y.first);
    set_wrap(2, x.first, y.second);
    set_wrap(3, x.second, y.second);
    path_wrap_count = 4;
    return;
  }
  if (x.first != x.second) set_wrap(1, x.second, y.first);
  else set_wrap(1, x.first, y.second);
  path_wrap_count = 2;
}

// 00420f80
GAME_FUNCTION void set_path_wrap(const FoundRoute *ends, u8 wrap) {
  const PathNode around = path_wrap(wrap);
  set_ends(*ends, around.x, around.y);
  PathNode *place = landing_places;
  for (i32 x = -2; x <= 2; x += 2) {
    for (i32 y = -2; y <= 2; y += 2) {
      if (x == 0 && y == 0) continue;
      place->x = (person_path.goal.x & ~1) + x;
      place->y = (person_path.goal.y & ~1) + y;
      place++;
    }
  }
}

// 00422df0
GAME_FUNCTION void measure_search_path(RouteMeasure *measure) {
  if (!measure->measure_route) return;
  i32 length = 0;
  u32 territories = 0;
  for (u32 i = 0; i < person_path.node_count; i++) {
    PathNode position = i == 0 ? person_path.start : person_path.nodes[i - 1];
    const PathNode to = person_path.nodes[i];
    initialize_path_line(&position, &to);
    while (!position.is_at(to)) {
      length++;
      territories |= cell_at(position.place()).territory;
      position.move(path_line.next());
    }
  }
  territories >>= 4;  // the low half says something else
  measure->measure_route = 0;
  measure->probed_route_length = length;
  for (i32 tribe = 0; tribe < game_state.tribes_in_level; tribe++)
    if (is_tribe_out(tribe)) territories &= ~(1 << tribe);
  measure->route_territories = territories;
}

static void add_point(FoundRoute &found, i32 number, i32 x, i32 y, u8 in_vehicle) {
  RoutePoint &point = found.points[number];
  point.x = x;
  point.y = y;
  point.in_vehicle = in_vehicle;
}

static bool is_close(const RoutePoint &a, const RoutePoint &b) {
  return distance(a.x, b.x) < 3 && distance(a.y, b.y) < 3;
}

/** How many of the last points are only the way ashore. An order that is done from the boat needs no landing. */
static i32 count_points_ashore(const FoundRoute &found) {
  const i32 count = found.point_count;
  if (count < 2) return 0;
  const RoutePoint &last = found.points[count - 1], &before = found.points[count - 2];
  if (!last.place().is_at(found.to.place()) || last.in_vehicle != 0) return 0;
  if (before.in_vehicle == 1) return is_close(last, before) ? 1 : 0;
  if (count < 3 || before.in_vehicle != 0) return 0;
  const RoutePoint &landing = found.points[count - 3];
  return landing.in_vehicle == 1 && is_close(last, landing) ? 2 : 0;
}

// 00421960
// A leg of half the world or more gets a point in its middle
GAME_FUNCTION void collect_search_path(FoundRoute *found) {
  path_ends_at_shore = false;
  const PathNode &start = person_path.start, &goal = person_path.goal;
  found->from.x = start.x;
  found->from.y = start.y;
  found->from.in_vehicle = start.in_vehicle;
  found->to.x = goal.x;
  found->to.y = goal.y;
  found->to.in_vehicle = goal.in_vehicle;

  i32 count = 0;
  const PathNode *previous = &start;
  for (u32 i = 0; i < person_path.node_count; i++) {
    const PathNode &node = person_path.nodes[i];
    if (distance(node.x, previous->x) >= 128 || distance(node.y, previous->y) >= 128)
      add_point(*found, count++, (node.x + previous->x) >> 1, (node.y + previous->y) >> 1, node.in_vehicle);
    add_point(*found, count++, node.x, node.y, node.in_vehicle);
    previous = &node;
  }
  found->point_count = count;

  const PersonPart &person = game_state.path_person->as_person;
  const Order &order = game_state.orders[person.orders[person.order_cursor]];
  if (!order_types[order.command].has(OrderFlag::done_from_vehicle)) return;
  const i32 ashore = count_points_ashore(*found);
  found->point_count -= ashore;
  if (ashore) path_ends_at_shore = true;
}

/**
 * Try the gentle ground first, then the steep one. `stay_aboard`: so many obstacles must lie behind a boat before
 * somebody may get out. The second try goes on with what the first has left of it.
 */
static PathResult search_both_grounds(u8 stay_aboard) {
  game_state.path_stay_aboard = stay_aboard;
  game_state.walk_map_pointer = game_state.gentle_walk_mask;
  const PathResult gentle = solve_person_path();
  if (gentle == PathResult::found) return gentle;
  game_state.walk_map_pointer = game_state.steep_walk_mask;
  const PathResult steep = solve_person_path();
  return steep == PathResult::none ? gentle : steep;
}

/**
 * Try all ways round the world. The first one that leads to the goal wins, even if another is shorter. To a goal on
 * water a boat first tries to go all the way, unless `turns_aboard` says how long to stay in it.
 */
static PathResult search_all_ways(bool goal_is_land, bool has_boats, i32 turns_aboard) {
  constexpr u8 all_the_way = 0xff;
  const bool tries_full_ride = has_boats && !goal_is_land && turns_aboard == 0;
  const u8 short_ride = has_boats ? turns_aboard : 0;
  PathResult result = PathResult::none;
  list_path_wraps(&game_state.found_route);
  for (path_wrap_index = 0; path_wrap_index < path_wrap_count; path_wrap_index++) {
    set_path_wrap(&game_state.found_route, path_wrap_index);
    if (tries_full_ride) {
      const PathResult found = search_both_grounds(all_the_way);
      if (found == PathResult::found) return found;
      if (found == PathResult::closed) result = found;
      // Once one way was closed, the others get no short ride either
      if (result == PathResult::closed) continue;
    }
    const PathResult found = search_both_grounds(short_ride);
    if (found == PathResult::found) return found;
    if (found == PathResult::closed) result = found;
  }
  return result;
}

static void write_answer() {
  person_path.drop_repeats();
  smooth_search_path(&person_path, 0);
  measure_search_path(&game_state.route_measure);
  collect_search_path(&game_state.found_route);
}

/** Search with boats if he may use them, and then perhaps once more without. */
static RouteSearch try_boats_then_feet(Object &person, const RoutePoint &start, const RoutePoint &goal,
                                       i32 turns_aboard, bool may_use_boats) {
  if (start.place().is_at(goal.place())) return RouteSearch::found;
  const TerrainCategory &goal_terrain = terrain_of(cell_at(goal.place()));
  const bool is_passenger = is_aboard(person);
  if (is_passenger) may_use_boats = true;
  else if (goal.in_vehicle && goal_terrain.is(Terrain::water)) return RouteSearch::none;

  person_path_searches++;
  game_state.path_steepest = steep_walk_limit;
  game_state.path_person = &person;
  game_state.path_most_nodes =
      tribe_of(person.tribe).player_type == PlayerType::computer ? computer_path_nodes : player_path_nodes;
  game_state.path_may_use_boats = may_use_boats;
  const PathResult result = search_all_ways(goal_terrain.is(Terrain::land), boat_count && may_use_boats, turns_aboard);
  if (result == PathResult::found) {
    write_answer();
    if (path_ends_at_shore) person.set(Flag4::goal_was_moved);
    return RouteSearch::found;
  }

  // Where an obstacle has no way round, a boat may have led there. So try once more without. The original
  // means the last way round the world, but the index is already one further. For 2 ways that is an old entry
  // or the third, for 4 see path_wrap
  if (result != PathResult::closed || !game_state.path_may_use_boats) return RouteSearch::none;
  if (is_aboard(person) || !line_probe.vehicle) return RouteSearch::none;
  game_state.path_may_use_boats = false;
  set_path_wrap(&game_state.found_route, path_wrap_index);
  if (solve_person_path() != PathResult::found) return RouteSearch::none;
  write_answer();
  return RouteSearch::found;
}

// 00420840
GAME_FUNCTION RouteSearch search_person_path(u32, Object *person, RoutePoint *start, RoutePoint *goal, i32 turns_aboard,
                                             u8 may_use_boats) {
  person->clear(Flag4::goal_was_moved);
  const Cell &start_cell = cell_at(start->place());
  start->in_vehicle = false;
  if (!terrain_of(start_cell).is(Terrain::land)) {
    if (Object *const boat = boat_in_cell(&start_cell)) {
      start->in_vehicle = true;
      line_probe.vehicle = boat;
    }
  }
  goal->in_vehicle = !terrain_of(cell_at(goal->place())).is(Terrain::land);
  FoundRoute &found = game_state.found_route;
  found.point_count = 0;
  found.from = *start;
  found.to = *goal;
  const RouteSearch result = try_boats_then_feet(*person, *start, *goal, turns_aboard, may_use_boats);
  game_state.walk_map_pointer = game_state.steep_walk_mask;
  return result;
}
