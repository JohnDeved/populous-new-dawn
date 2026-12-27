// Routes for people, and the search that finds them.
#pragma once
#include "records/state.h"
#include "world/world.h"

/** What came of one try. Closed: the search went all round an obstacle, so there is no way. */
enum class PathResult : i32 { found, none, closed };
enum class RouteSearch : u32 { found, none };

extern "C" {
  // The search for a person, person_path.cpp

  /**
   * Search a route from `start` to `goal`. The answer is in game_state.found_route. Both ends also get to know
   * whether they lie on water. `turns_aboard`: see search_all_ways. The first number has no meaning.
   */
  RouteSearch search_person_path(u32 unused, Object *person, RoutePoint *start, RoutePoint *goal, i32 turns_aboard,
                                 u8 may_use_boats);
  /** List the two or four ways round the world to a goal, the shortest first. */
  void list_path_wraps(const FoundRoute *ends);
  /** Set start and goal of person_path for one way round the world, and list the cells around the goal. */
  void set_path_wrap(const FoundRoute *ends, u8 wrap);
  /** Count the steps of person_path and note whose territory it crosses, if somebody has asked. */
  void measure_search_path(RouteMeasure *measure);
  /** Write person_path down as a route. */
  void collect_search_path(FoundRoute *found);
  void clear_buffer_6513e0();

  // One try on the walking grid, search.cpp

  /** Search the way from person_path.start to its goal. It is not the shortest one. */
  PathResult solve_person_path();
  /** Leave out nodes that a straight line can skip, from node `first` on, until nothing changes any more. */
  void smooth_search_path(GridPath *path, u32 first);
  /** Begin a straight walk in path_line. */
  void initialize_path_line(const PathNode *from, const PathNode *to);
  Direction next_line_direction();
  /** Whether the straight line between two places is free, without a change of vehicle. */
  u8 path_segment_clear(const PathNode *from, const PathNode *to, u8 in_vehicle);
  /** Walk straight from cell to cell. Returns the first obstacle. */
  Obstacle test_straight_line(Object *person, PackedCell from, PackedCell to);
  /** Try one step. `last` remembers the cell and the boat. A step into or out of a boat sets changes_vehicle. */
  Obstacle probe_path_step(const PathNode *from, Direction direction, PathProbe *last);
  /** Move one of the two followers one step along the obstacle. */
  void step_path_obstacle(i32 index);
  /** Add the way of a follower to person_path. 0 when there is no more room. */
  u8 append_obstacle_path(i32 index);

  // Where one can walk, walk_map.cpp

  /** Make both maps anew around a cell, up to `radius` cells away. */
  void update_walk_masks(PackedCell cell, i16 radius);
  /** Whether the ground in a quarter of a cell is flat enough to walk on. */
  bool terrain_quarter_passable(PackedCell quarter, i32 steepest);
  /** Whether a cell is closed to the person whose path is searched, path_person. */
  u32 path_cell_blocked(PackedCell cell_number);

  // The table of routes, routes.cpp

  void attach_route(Object *object, i16 route);
  /** Nobody else may share this route, and it stays when nobody uses it. */
  void attach_reserved_route(Object *object, i16 route);
  void release_route(Object *object);
  /** Middle of the cell of a point. Behind the last point it is the start of the route. */
  void route_point_position(i32 number, i32 step, MapPoint *position);
  /** A route that is there already, or 0. */
  u16 reusable_person_route(const Object *person, const RoutePoint *from, const RoutePoint *to);
  /** Search a way and store it. Returns the number of the route, or 0. */
  u16 build_person_route(Object *person, RoutePoint *from, RoutePoint *to, u32 turns_aboard);
  /** The same, after correct_route_endpoints. The two points stay as they are. */
  u16 build_corrected_route(Object *person, const RoutePoint *from, const RoutePoint *to, u32 turns_aboard);
  /** correct_ends for a route from cell to cell. */
  void correct_route_endpoints(Object *person, RoutePoint *from, RoutePoint *to);
  void age_failed_routes();
  /** Forget that there was no way between the ends of this route. */
  void clear_failed_route(i32 number);

  // Where a person goes, destinations.cpp

  /** Plan a route to a point, and turn to its first waypoint. */
  void set_planned_person_destination(Object *person, const MapPoint *point);
  /** Walk straight to a point, without a route. */
  void set_direct_person_destination(Object *person, const MapPoint *point);
  /** Walk to a place in a formation. Goal and waypoint stay. */
  void set_formation_destination(Object *person, const MapPoint *point);
  /** Note where a person wants to go, and find a way. Without one he walks straight there. */
  void plan_person_destination(Object *person, const MapPoint *goal);
  /**
   * A player who gives an order to people in a boat means the boat too. They forget it on landing if they cannot
   * get out here, or if their route does not begin on board.
   */
  void mark_orders_end_at_landing(Object *person);
  /** Two vehicles must not stop in the same cell. So take the nearest free one, and reserve it. */
  void adjust_vehicle_destination(Object *person, MapPoint *destination);
  /** Once a turn. A reservation ends when its turns are over. */
  void step_landing_reservations();
  /** Move a point on the coast toward the water, by `distance` units. */
  void move_point_to_water(MapPoint *point, i16 distance);

  // From waypoint to waypoint, following.cpp

  /** When the next waypoint is near: board or leave a vehicle, go on to the next one, or finish the route. */
  void advance_route(Object *person);
  /** Near the waypoint: let the person out, or stop at the shore if he does his work from inside. */
  void arrive_with_vehicle(Object *vehicle, Object *person);
  /** Whether the vehicle for the rest of the route is still there. */
  u8 route_vehicle_available(const Object *person);
}

/** Take a person's route away. Without users it is free again, unless it is reserved. */
inline void drop_route(Object &object) {
  if (object.route == 0) return;
  Route &route = game_state.routes[object.route];
  object.route = 0;
  object.route_step = 0;
  if (route.references <= 0 || --route.references > 0) return;
  game_state.routes_in_use--;
  if (!route.has(RouteFlag::reserved)) route.flags = 0;
}

inline void take_route(Object &object, i16 number) {
  Route &route = game_state.routes[number];
  game_state.last_route = number;
  if (route.references < 1) game_state.routes_in_use++;
  route.references++;
  object.route_step = 0;
  object.route = number;
}

inline void turn_to(Object &person, MapPoint point) {
  person.turn_to = point;
  person.set(Flag2::turns_now);
  person.clear(Flag2::turns_to_angle);
}

/** Where a route begins and ends on the map. */
struct RouteEnds {
  MapPoint start, goal;
  bool start_is_moved = false, goal_is_moved = false;
};

/**
 * Move the ends out of buildings and off the coast. A passenger starts where his vehicle is. The two cells are
 * those of the first ends.
 */
RouteEnds correct_ends(Object &person, RouteEnds ends, HalfCell start_place, HalfCell goal_place);
