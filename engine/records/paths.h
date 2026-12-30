// Routes, and the path search that makes them. Both count in half cells.
#pragma once
#include "records/objects.h"

#pragma pack(push, 1)

/** A point of a route. */
struct RoutePoint {
  u8 x, y;
  u8 in_vehicle;
  u8 unused;

  HalfCell place() const { return {x, y}; }
};
static_assert(sizeof(RoutePoint) == 0x4);

enum class RouteFlag : u8 {
  has_vehicle_leg = 0x1,
  ends_at_balloon = 0x2,
  reserved = 0x4,  // not shared, and kept without users
};

struct Route {
  static constexpr int most_points = 23;

  i16 references;
  u8 flags;
  u8 unknown_3;
  RoutePoint from;
  RoutePoint to;
  RoutePoint points[24];
  u8 point_count;

  bool has(RouteFlag flag) const { return flags & u8(flag); }
  void set(RouteFlag flag) { flags |= u8(flag); }
  void clear(RouteFlag flag) { flags &= ~u8(flag); }
};
static_assert(sizeof(Route) == 0x6d);

/** A search that found nothing is not repeated for some turns. */
struct FailedRoute {
  i16 turns;
  u8 from_x, from_y;
  u8 unknown_4[0x6 - 0x4];
  u8 to_x, to_y;
  u8 unknown_8[0xa - 0x8];

  HalfCell from() const { return {from_x, from_y}; }
  HalfCell to() const { return {to_x, to_y}; }
  bool is(HalfCell start, HalfCell goal) const {
    return turns != 0 && from().is_at(start.corner()) && to().is_at(goal.corner());
  }
};
static_assert(sizeof(FailedRoute) == 0xa);

/** The answer of the search. Only the first points fit into a Route. */
struct FoundRoute {
  RoutePoint from;
  RoutePoint to;
  RoutePoint points[256];
  u8 point_count;
};
static_assert(sizeof(FoundRoute) == 0x409);

/** A cell where a vehicle is about to stop. */
struct LandingReservation {
  PackedCell cell;
  u8 turns;
};
static_assert(sizeof(LandingReservation) == 0x3);

/** A place of the search. It may lie outside of 0 to 255 when the way goes over the edge of the map. */
struct PathNode {
  i32 x, y;
  u8 in_vehicle;
  u8 unknown_9;

  HalfCell place() const { return {u8(x), u8(y)}; }
  bool is_at(const PathNode &other) const { return x == other.x && y == other.y; }
  void move(Direction direction);
};
static_assert(sizeof(PathNode) == 0xa);

struct GridPath {
  PathNode start;
  PathNode goal;
  PathNode nodes[256];  // where the way turns, and its end
  u32 node_count;

  void add(const PathNode &node) { nodes[node_count++] = node; }
  /** Of nodes at the same place keep the last. */
  void drop_repeats() {
    u32 kept = 0;
    for (u32 i = 0; i < node_count; i++)
      if (i + 1 == node_count || !nodes[i].is_at(nodes[i + 1])) nodes[kept++] = nodes[i];
    node_count = kept;
  }
};
static_assert(sizeof(GridPath) == 0xa18);

/** Why a step on the walking grid is not possible. */
enum class Obstacle : u8 {
  none = 0,
  building = 1,
  closed = 2,  // by the level file, or a coast for wild people
  steep = 3,
  water = 4,
  shore = 5,         // a boat cannot land here
  not_sailable = 6,  // another boat, or a coast where no boat can go
};

/** The last cell that was tried, and the vehicle on the way. */
struct PathProbe {
  const Cell *cell;
  Object *vehicle;
  Obstacle answer;
  u8 unknown_9;
};
static_assert(sizeof(PathProbe) == 0xa);

enum class FollowerState : i32 { idle, arrived, given_up, walking };

/** Walks along an obstacle. Follower 0 has it on one side, follower 1 on the other. */
struct PathFollower {
  PathProbe probe;
  GridPath path;
  PathNode start;
  PathNode position;
  i32 turn;  // 1 or -1: quarters toward the obstacle
  Direction direction;
  FollowerState state;
  u8 may_leave;
};
static_assert(sizeof(PathFollower) == 0xa43);

/** A straight walk on the grid: mostly along one axis, with steps on the other when `error` is large enough. */
struct PathLine {
  Direction x_direction;
  Direction y_direction;
  i32 x_distance;
  i32 y_distance;
  i32 error;
  u8 is_flat;

  Direction next();
};
static_assert(sizeof(PathLine) == 0x15);

#pragma pack(pop)

constexpr int most_path_wraps = 4;  // ways round the world to a goal

extern "C" {
  extern PathNode path_directions[4];
  extern i32 path_step_limit;
  extern i32 steep_walk_limit, gentle_walk_limit;          // height difference in a quarter of a cell
  extern u8 computer_path_nodes, player_path_nodes;        // the most that a path may have
  extern u8 computer_path_searches, player_path_searches;  // per turn and tribe, 0 is no limit

  // The search that is running
  extern GridPath person_path;
  extern PathFollower path_followers[2];
  extern PathProbe line_probe;
  extern PathLine path_line;
  extern PathNode path_wraps[most_path_wraps];
  extern PathNode landing_places[8];  // corners of the cells around the goal
  extern i8 path_wrap_count, path_wrap_index;
  extern u8 may_change_vehicle;  // the next step may lead into or out of a boat
  extern u8 changes_vehicle;     // the last step did
  extern u8 followers_parted, followers_met;
  extern u8 path_ends_at_shore;

  // Written, but nothing reads them
  extern u8 line_in_vehicle;
  extern u32 person_path_searches, path_attempts, path_obstacles_met, path_steps_taken, paths_too_long;
  extern u32 all_person_path_searches, all_path_attempts, all_paths_too_long;
  extern u8 unknown_006513e0[39278];
}

/** The original also asks for number 4, behind the table. There lies the first of the landing places. */
inline const PathNode &path_wrap(int number) {
  return number == most_path_wraps ? landing_places[0] : path_wraps[number];
}

inline void PathNode::move(Direction direction) {
  x += path_directions[i32(direction)].x;
  y += path_directions[i32(direction)].y;
}

inline HalfCell moved(HalfCell from, Direction direction) {
  const PathNode &step = path_directions[i32(direction)];
  return from.moved(step.x, step.y);
}

inline Direction PathLine::next() {
  if (x_distance <= error) {
    error -= x_distance;
    return y_direction;
  }
  error += y_distance;
  return x_direction;
}
