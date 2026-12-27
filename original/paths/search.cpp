// The search on the walking grid: straight to the goal, and round every obstacle on both sides at once.
// Nearly all the time of a dear turn goes into this file.
#include "../people/people.h"
#include "../vehicles/vehicles.h"
#include "paths.h"

// 00421f30
/** Begin a straight walk. */
GAME_FUNCTION void initialize_path_line(const PathNode *from, const PathNode *to) {
  PathLine &line = path_line;
  line.x_distance = distance(from->x, to->x);
  line.y_distance = distance(from->y, to->y);
  line.is_flat = line.y_distance < line.x_distance;
  line.x_direction = to->x > from->x ? Direction::plus_x : Direction::minus_x;
  line.y_direction = to->y > from->y ? Direction::plus_y : Direction::minus_y;
  if (from->x == to->x) line.x_direction = line.y_direction;
  if (from->y == to->y) line.y_direction = line.x_direction;
  line.error = line.y_distance / 2 + line.x_distance / 2;
}

// 00421ff0
GAME_FUNCTION Direction next_line_direction() { return path_line.next(); }

static bool is_walkable(HalfCell place) {
  const u32 number = place.y * 256 + place.x;
  return game_state.walk_map_pointer[number / 8] >> number % 8 & 1;
}

/** From land into water: only by boarding a boat that lies there. */
static Obstacle step_into_water(const Cell &cell, PathProbe &last) {
  if (!terrain_of(cell).is(Terrain::coast) || !may_change_vehicle) return Obstacle::water;
  Object *const boat = boarding_boat(game_state.path_person, &cell);
  if (!boat || boat == last.vehicle) return Obstacle::water;
  last.vehicle = boat;
  changes_vehicle = true;
  return Obstacle::none;
}

static Obstacle step_on_foot(const Cell &cell, PathProbe &last) {
  const Object *const person = game_state.path_person;
  const bool may_enter = person->has(Flag4::may_enter_building);
  const bool on_building = cell.has(CellFlag::building);
  if (on_building && !may_enter) return Obstacle::building;
  if (!terrain_of(cell).is(Terrain::land)) return step_into_water(cell, last);
  return on_building ? Obstacle(building_blocks_person(person, &cell)) : Obstacle::none;
}

static Obstacle step_by_boat(HalfCell from, HalfCell to, const Cell &cell, const PathProbe &last) {
  const TerrainCategory &terrain = terrain_of(cell);
  if (terrain.is(Terrain::land)) {
    const MapPoint landing = corner_of_cell(from);
    if (!may_change_vehicle || !vehicle_can_land(last.vehicle, &landing)) return Obstacle::shore;
    changes_vehicle = true;
    return Obstacle::none;
  }
  if (terrain.is(Terrain::no_landing) || !vehicle_cell_free(to.packed(), last.vehicle)) return Obstacle::not_sailable;
  return Obstacle::none;
}

// 00422020
/** Try one step on the walking grid. A step into or out of a boat also sets `changes_vehicle`. */
GAME_FUNCTION Obstacle probe_path_step(const PathNode *from, Direction direction, PathProbe *last) {
  changes_vehicle = false;
  const HalfCell to = moved(from->place(), direction);
  if (!is_walkable(to)) return Obstacle::steep;

  // Two steps in a row often end in the same cell
  const Cell &cell = cell_at(to);
  if (last->cell == &cell) return last->answer;

  Obstacle answer = Obstacle::none;
  if (from->in_vehicle == 0) answer = step_on_foot(cell, *last);
  if (from->in_vehicle == 1) answer = step_by_boat(from->place(), to, cell, *last);

  if (changes_vehicle) {
    last->cell = nullptr;
  } else {
    last->cell = &cell;
    last->answer = answer;
  }
  return answer;
}

// 00421cb0
/** Whether the straight line between two places is free, without a change of vehicle. */
GAME_FUNCTION u8 path_segment_clear(const PathNode *from, const PathNode *to, u8 in_vehicle) {
  PathNode position = *from;
  const PathNode goal = *to;
  line_in_vehicle = in_vehicle;
  may_change_vehicle = false;
  line_probe.cell = nullptr;
  initialize_path_line(from, to);
  while (!position.is_at(goal)) {
    const Direction ahead = path_line.next();
    if (probe_path_step(&position, ahead, &line_probe) != Obstacle::none) return false;
    position.move(ahead);
  }
  return true;
}

// 00421da0
/** Walk straight from cell to cell. Returns the first obstacle. */
GAME_FUNCTION Obstacle test_straight_line(Object *person, PackedCell from, PackedCell to) {
  const HalfCell first = unpacked(from).corner(), last = unpacked(to).corner();
  PathNode position{first.x, first.y, 0, 0};
  const PathNode goal{last.x, last.y, 0, 0};
  game_state.path_person = person;
  game_state.path_steepest = steep_walk_limit;
  game_state.path_stay_aboard = 0;
  const Cell &cell = cell_at(first);
  line_probe.vehicle = terrain_of(cell).is(Terrain::land) ? nullptr : boat_in_cell(&cell);
  position.in_vehicle = line_probe.vehicle != nullptr;
  line_in_vehicle = position.in_vehicle;
  may_change_vehicle = false;
  line_probe.cell = nullptr;
  initialize_path_line(&position, &goal);
  while (!position.is_at(goal)) {
    const Direction ahead = path_line.next();
    const Obstacle obstacle = probe_path_step(&position, ahead, &line_probe);
    if (obstacle != Obstacle::none) return obstacle;
    position.move(ahead);
  }
  return Obstacle::none;
}

static bool may_change_vehicle_at(const PathNode &position) {
  return game_state.path_may_use_boats && !(game_state.path_stay_aboard && position.in_vehicle);
}

/** Go on after a step that was free. Where the vehicle changes, both sides of the shore belong to the path. */
static void take_step(PathNode &position, Direction ahead, GridPath &path) {
  if (!changes_vehicle) return position.move(ahead);
  path.add(position);
  position.move(ahead);
  position.in_vehicle = !position.in_vehicle;
  path.add(position);
}

/** A boat may stop here to let people out for a goal on land. */
static bool can_land_here(const PathNode &position, const PathNode &goal, const Object *boat) {
  if (!position.in_vehicle || goal.in_vehicle) return false;
  const MapPoint corner = corner_of_cell(position.place());
  if (!vehicle_can_land(boat, &corner)) return false;
  for (const PathNode &landing : landing_places)
    if (landing.x == (position.x & ~1) && landing.y == (position.y & ~1)) return true;
  return false;
}

/** At the goal. For a boat the cells beside it will do. */
static bool has_reached(const PathNode &position, const PathNode &goal) {
  if (position.is_at(goal)) return true;
  return position.in_vehicle && distance(position.x, goal.x) < 2 && distance(position.y, goal.y) < 2;
}

/** Whether a place lies further in this direction than the goal. */
static bool is_past(const PathNode &goal, Direction direction, const PathNode &place) {
  switch (direction) {
    case Direction::plus_y: return place.y > goal.y;
    case Direction::plus_x: return place.x > goal.x;
    case Direction::minus_y: return place.y < goal.y;
    case Direction::minus_x: return place.x < goal.x;
  }
  return false;
}

/** On one axis: between start and goal, or one step beside them. No limit when both are the same. */
static bool is_between(i32 start, i32 goal, i32 place) {
  return start == goal || (smaller(start, goal) - 1 <= place && place <= larger(start, goal) + 1);
}

/** From here the way to the goal goes on without the obstacle. `ahead` is the direction of the last step. */
static bool can_leave_obstacle(PathFollower &follower, Direction ahead) {
  const PathNode &position = follower.position, &goal = follower.path.goal, &start = follower.start;
  if (!follower.may_leave) return false;
  if (is_past(goal, follower.direction, position)) return false;
  if (is_past(goal, turned(follower.direction, follower.turn + 2), position)) return false;
  if (!is_between(start.x, goal.x, position.x) || !is_between(start.y, goal.y, position.y)) return false;
  if (position.is_at(start)) return false;

  PathNode next = position;
  if (probe_path_step(&next, ahead, &follower.probe) != Obstacle::none) return false;
  next.move(follower.direction);
  if (next.x == goal.x || next.y == goal.y) return true;
  return probe_path_step(&next, ahead, &follower.probe) == Obstacle::none;
}

/** When the followers meet face to face behind the obstacle, there is no way round it. */
static void notice_meeting() {
  PathFollower &left = path_followers[0], &right = path_followers[1];
  if (!followers_parted || !left.position.is_at(right.position)) return;
  if (left.direction == opposite(right.direction)) {
    followers_met = true;
    left.state = right.state = FollowerState::given_up;
  } else {
    followers_parted = false;
  }
}

/** Turn away from the obstacle until a step is free. False when there is none. */
static bool find_free_direction(PathFollower &follower, bool &has_turned) {
  for (int tries = 0; tries < 4; tries++) {
    if (probe_path_step(&follower.position, follower.direction, &follower.probe) == Obstacle::none) return true;
    has_turned = true;
    follower.direction = turned(follower.direction, -follower.turn);
  }
  return false;
}

/** One step. The corners of the way are noted: every turn, every change of vehicle and the end. */
static void follow_obstacle(PathFollower &follower) {
  PathNode &position = follower.position;
  bool has_turned = false;
  may_change_vehicle = may_change_vehicle_at(position);
  if (!find_free_direction(follower, has_turned)) {
    follower.state = FollowerState::given_up;
    return;
  }
  const Direction ahead = follower.direction;
  const bool changed_vehicle = changes_vehicle;
  take_step(position, ahead, follower.path);

  if (!changed_vehicle) {
    const Direction toward_obstacle = turned(ahead, follower.turn);
    if (probe_path_step(&position, toward_obstacle, &follower.probe) == Obstacle::none) {
      has_turned = true;
      follower.direction = toward_obstacle;
      if (changes_vehicle && can_land_here(position, follower.path.goal, follower.probe.vehicle)) {
        follower.path.add(position);
        position = follower.path.goal;
        follower.state = FollowerState::arrived;
        return;
      }
      if (changes_vehicle && !position.in_vehicle) follower.probe.vehicle = nullptr;
    }
    if (has_turned) {
      follower.path.add(position);
      follower.may_leave = !is_past(follower.path.goal, ahead, position);
    }
    if (!has_reached(position, follower.path.goal) && !can_leave_obstacle(follower, ahead)) return notice_meeting();
  }
  follower.state = FollowerState::arrived;
  if (!has_turned) follower.path.add(position);
}

static u32 most_nodes() { return i32(game_state.path_most_nodes); }

// 004222d0
/** Move one of the two followers one step along the obstacle. */
GAME_FUNCTION void step_path_obstacle(i32 index) {
  PathFollower &follower = path_followers[index];
  if (follower.state != FollowerState::walking) return;
  const u32 count_before = follower.path.node_count;
  follow_obstacle(follower);
  const bool is_full = most_nodes() <= follower.path.node_count + person_path.node_count;
  if (follower.path.node_count != count_before && is_full) follower.state = FollowerState::given_up;
}

// 004229a0
/** Add the way of a follower to the path. 0 when there is no more room. */
GAME_FUNCTION u8 append_obstacle_path(i32 index) {
  const PathFollower &follower = path_followers[index];
  bool has_room = true;
  for (i32 i = 0; i < i32(follower.path.node_count); i++) {
    if (i32(person_path.node_count) >= game_state.path_most_nodes) {
      has_room = false;
      break;
    }
    const PathNode &node = follower.path.nodes[i];
    if (i == 0 || !node.is_at(follower.path.nodes[i - 1])) person_path.add(node);
  }
  line_probe.vehicle = follower.probe.vehicle;
  return has_room;
}

/** How many nodes a straight line can leave out from here, up to 4. */
static u32 find_shortcut(const GridPath &path, const PathNode &from, u32 at) {
  for (u32 skip = 4; skip > 0; skip--) {
    if (at + skip >= path.node_count) continue;
    const PathNode &to = path.nodes[at + skip];
    if (to.in_vehicle == from.in_vehicle && path_segment_clear(&from, &to, from.in_vehicle)) return skip;
  }
  return 0;
}

// 00421b70
/** Leave out nodes that a straight line can skip, until nothing changes any more. */
GAME_FUNCTION void smooth_search_path(GridPath *path, u32 first) {
  bool has_changed;
  do {
    has_changed = false;
    PathNode from = first == 0 ? path->start : path->nodes[first - 1];
    u32 kept = first;
    for (u32 at = first; at < path->node_count;) {
      if (const u32 skip = find_shortcut(*path, from, at)) {
        at += skip;
        has_changed = true;
      } else {
        from = path->nodes[kept++] = path->nodes[at++];
      }
    }
    path->node_count = kept;
  } while (has_changed);
}

static void start_follower(PathFollower &follower, const PathNode &position, i32 turn, Direction direction) {
  follower.position = follower.start = follower.path.start = position;
  follower.path.goal = person_path.goal;
  follower.path.node_count = 0;
  follower.turn = turn;
  follower.state = FollowerState::walking;
  follower.may_leave = true;
  follower.probe.cell = nullptr;
  follower.probe.vehicle = line_probe.vehicle;
  follower.direction = direction;
}

static bool is_full() { return most_nodes() <= person_path.node_count; }

/** What became of a part of the way. */
enum class Progress { goes_on, begins_anew, arrived, too_many_nodes, failed };

/** Send both followers round an obstacle. The first who gets round it wins. */
static Progress go_round_obstacle(PathNode &position, Direction ahead, i32 &steps) {
  PathFollower &left = path_followers[0], &right = path_followers[1];
  start_follower(left, position, 1, turned(ahead, -1));
  start_follower(right, position, -1, turned(ahead, 1));
  followers_parted = followers_met = false;
  while (true) {
    step_path_obstacle(0);
    step_path_obstacle(1);
    if (!left.position.is_at(right.position)) followers_parted = true;
    steps += 2;
    if (left.state == FollowerState::given_up && right.state == FollowerState::given_up) {
      left.state = right.state = FollowerState::idle;
      const u32 longer = larger(left.path.node_count, right.path.node_count);
      return longer + person_path.node_count < most_nodes() ? Progress::failed : Progress::too_many_nodes;
    }
    if (left.state == FollowerState::arrived || right.state == FollowerState::arrived) break;
    if (steps > path_step_limit) return Progress::failed;
  }
  const i32 winner = left.state == FollowerState::arrived ? 0 : 1;
  GridPath &path = path_followers[winner].path;
  path.drop_repeats();
  smooth_search_path(&path, 0);
  left.state = right.state = FollowerState::idle;
  if (!append_obstacle_path(winner)) return is_full() ? Progress::too_many_nodes : Progress::goes_on;

  position = person_path.nodes[person_path.node_count - 1];
  if (has_reached(position, person_path.goal)) return Progress::arrived;
  if (game_state.path_stay_aboard) game_state.path_stay_aboard--;
  return Progress::begins_anew;
}

/** One step straight to the goal, or the whole way round what stops it. */
static Progress step_ahead(PathNode &position, i32 &steps) {
  const Direction ahead = path_line.next();
  may_change_vehicle = may_change_vehicle_at(position);
  if (probe_path_step(&position, ahead, &line_probe) == Obstacle::none) {
    steps++;
    const bool changed_vehicle = changes_vehicle;
    take_step(position, ahead, person_path);
    if (changed_vehicle && is_full()) return Progress::too_many_nodes;
  } else {
    person_path.add(position);
    if (is_full()) return Progress::too_many_nodes;
    path_obstacles_met++;
    if (can_land_here(position, person_path.goal, line_probe.vehicle)) {
      person_path.add(position);
      position = person_path.goal;
      return Progress::arrived;
    }
    const Progress progress = go_round_obstacle(position, ahead, steps);
    if (progress != Progress::goes_on) return progress;
  }
  if (position.is_at(person_path.goal)) return Progress::arrived;
  return steps > path_step_limit ? Progress::failed : Progress::goes_on;
}

// 00421130
/** Search the way from person_path.start to its goal. It is not the shortest one. */
GAME_FUNCTION PathResult solve_person_path() {
  PathNode position = person_path.start;
  line_in_vehicle = position.in_vehicle;
  may_change_vehicle = false;
  person_path.node_count = 0;
  path_attempts++;
  game_state.path_searches_of_tribe[i32(game_state.path_person->tribe)]++;
  line_probe.vehicle = nullptr;
  const Cell &cell = cell_at(position.place());
  if (!terrain_of(cell).is(Terrain::land)) line_probe.vehicle = boat_in_cell(&cell);

  i32 steps = 0;
  Progress progress = Progress::begins_anew;
  while (progress == Progress::goes_on || progress == Progress::begins_anew) {
    if (progress == Progress::begins_anew) {
      line_probe.cell = nullptr;
      initialize_path_line(&position, &person_path.goal);
    }
    progress = step_ahead(position, steps);
  }
  path_steps_taken += steps;
  if (progress == Progress::arrived) {
    person_path.add(position);
    return PathResult::found;
  }
  if (progress == Progress::too_many_nodes) paths_too_long++;
  return followers_met ? PathResult::closed : PathResult::none;
}
