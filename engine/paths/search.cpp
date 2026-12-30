// The search on the walking grid: straight to the goal, and round every obstacle on both sides at once.
// Nearly all the time of a dear turn goes into this file.
#include "paths/paths.h"
#include "people/people.h"
#include "vehicles/vehicles.h"

// 00421f30
HOOKABLE void initialize_path_line(const PathNode *from, const PathNode *to) {
  PathLine &line = path_line;
  const i32 x = to->x - from->x, y = to->y - from->y;
  line.is_flat = absolute(y) < absolute(x);
  line.x_direction = x > 0 ? Direction::plus_x : Direction::minus_x;
  line.y_direction = y > 0 ? Direction::plus_y : Direction::minus_y;
  if (from->x == to->x) line.x_direction = line.y_direction;
  if (from->y == to->y) line.y_direction = line.x_direction;
  line.x_distance = absolute(x);
  line.y_distance = absolute(y);
  line.error = line.y_distance / 2 + line.x_distance / 2;
}

// 00421ff0
HOOKABLE Direction next_line_direction() { return path_line.next(); }

/** From land into water: only by boarding a boat that lies there. */
static Obstacle step_into_water(const Cell &cell, PathProbe &last) {
  if (!terrain_of(cell).is(Terrain::coast) || !may_change_vehicle) return Obstacle::water;
  Object *const boat = boarding_boat(game_state.path_person, &cell);
  if (!boat || boat == last.vehicle) return Obstacle::water;
  changes_vehicle = true;
  last.vehicle = boat;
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
HOOKABLE Obstacle probe_path_step(const PathNode *from, Direction direction, PathProbe *last) {
  const u8 in_vehicle = from->in_vehicle;
  changes_vehicle = false;
  const HalfCell place = from->place(), to = moved(place, direction);
  if (!is_walkable(to)) return Obstacle::steep;

  // Two steps in a row often end in the same cell
  const Cell &cell = cell_at(to);
  if (last->cell == &cell) return last->answer;

  Obstacle answer = Obstacle::none;
  if (in_vehicle == 0) answer = step_on_foot(cell, *last);
  if (in_vehicle == 1) answer = step_by_boat(place, to, cell, *last);

  if (changes_vehicle) {
    last->cell = nullptr;
  } else {
    last->cell = &cell;
    last->answer = answer;
  }
  return answer;
}

/** A straight line, without a change of vehicle. */
static void begin_line(const PathNode *from, const PathNode *to) {
  may_change_vehicle = false;
  line_probe.cell = nullptr;
  initialize_path_line(from, to);
}

/** Walk along the line that begin_line has begun. */
static Obstacle first_obstacle(PathNode position, PathNode goal) {
  while (!position.is_at(goal)) {
    const Direction ahead = path_line.next();
    const Obstacle obstacle = probe_path_step(&position, ahead, &line_probe);
    if (obstacle != Obstacle::none) return obstacle;
    position.move(ahead);
  }
  return Obstacle::none;
}

// 00421cb0
HOOKABLE u8 path_segment_clear(const PathNode *from, const PathNode *to, u8 in_vehicle) {
  const PathNode position = *from, goal = *to;
  line_in_vehicle = in_vehicle;
  begin_line(from, to);
  return first_obstacle(position, goal) == Obstacle::none;
}

// 00421da0
HOOKABLE Obstacle test_straight_line(Object *person, PackedCell from, PackedCell to) {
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
  begin_line(&position, &goal);
  return first_obstacle(position, goal);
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
  const Direction away = turned(follower.direction, -follower.turn);
  if (is_past(goal, follower.direction, position) || is_past(goal, away, position)) return false;
  if (!is_between(start.x, goal.x, position.x) || !is_between(start.y, goal.y, position.y)) return false;
  if (position.is_at(start)) return false;

  // The original tests the direction of the last step, but moves on in the new one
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
HOOKABLE void step_path_obstacle(i32 index) {
  PathFollower &follower = path_followers[index];
  if (follower.state != FollowerState::walking) return;
  const u32 count_before = follower.path.node_count;
  follow_obstacle(follower);
  const bool is_full = most_nodes() <= follower.path.node_count + person_path.node_count;
  if (follower.path.node_count != count_before && is_full) follower.state = FollowerState::given_up;
}

// 004229a0
HOOKABLE u8 append_obstacle_path(i32 index) {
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
HOOKABLE void smooth_search_path(GridPath *path, u32 first) {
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
HOOKABLE PathResult solve_person_path() {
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
