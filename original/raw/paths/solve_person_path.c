#include "../original.h"

/* path_followers holds two of these: 0 keeps the obstacle on one side, 1 on the other */
typedef struct {
  int last_probe;
  T_object *vehicle;
  undefined2 field_0x8;
  T_path_node points [258]; /* 0 the start, 1 the goal, then the way */
  uint count;
  T_path_node start;
  T_path_node position;
  int turn;
  uint direction;
  int state; /* 0 idle, 1 arrived, 2 given up, 3 walking */
  byte field_0xa42;
} __attribute__((packed)) follower;

// 00421130
/* Search a route: walk straight and follow obstacles on both sides */

int solve_person_path(void)

{
  follower *followers;
  follower *winner;
  T_path_node position;
  T_path_node goal;
  T_path_node *from;
  T_path_node *to;
  T_object *vehicle;
  uint *landing;
  ushort shore [2];
  ushort cell;
  uint index;
  int direction;
  int error;
  int step_limit;
  int steps;
  int left;
  int which;
  int i;
  bool arrived;
  bool full;
  bool lands;
  bool repeated;

  followers = (follower *)path_followers;
  goal = path_nodes[1];
  position = path_nodes[0];
  steps = 0;
  arrived = false;
  full = false;
  step_limit = path_step_limit;
  DAT_006513d8 = path_nodes[0].in_vehicle;
  DAT_006513d7 = 0;
  path_node_count = 0;
  DAT_0064f484 = DAT_0064f484 + 1;
  *(short *)(&game_state.field_0xb863e + *(sbyte *)(PART(game_state,755280,4) + 0x2f) * 2) =
       *(short *)(&game_state.field_0xb863e + *(sbyte *)(PART(game_state,755280,4) + 0x2f) * 2) + 1;
  cell = CONCAT11(path_nodes[0].y,path_nodes[0].x);
  DAT_0064f4a4 = 0;
  index = (cell & 0xfe) * 2 | cell & 0xfe00;
  if (((terrain_categories[(&game_state.cells[0].category)[index * 4] & 0xf].kind & 1) == 0) &&
     (vehicle = boat_in_cell(index * 4 + 0x8a03e4), vehicle != (T_object *)0x0)) {
    DAT_0064f4a4 = (uint)vehicle;
  }
restart:
  DAT_0064f4a0 = 0;
  initialize_path_line(&position,&goal);
  do {
    direction = DAT_006513c0;
    error = DAT_006513cc;
    if (DAT_006513c8 <= DAT_006513d0) {
      direction = DAT_006513c4;
      error = -DAT_006513c8;
    }
    DAT_006513d0 = DAT_006513d0 + error;
    if ((PART(game_state,755277,1) == '\0') ||
       ((PART(game_state,755278,1) != '\0' && (position.in_vehicle != 0)))) {
      DAT_006513d7 = 0;
    }
    else {
      DAT_006513d7 = 1;
    }
    if ((char)probe_path_step(&position,direction,&DAT_0064f4a0) == '\0') {
      steps = steps + 1;
      if (DAT_006513dc != '\0') { /* get into or out of a boat */
        path_nodes[path_node_count + 2] = position;
        path_node_count = path_node_count + 1;
        position.x = position.x + path_directions[direction].x;
        position.y = position.y + path_directions[direction].y;
        position.in_vehicle = position.in_vehicle == 0;
        path_nodes[path_node_count + 2] = position;
        path_node_count = path_node_count + 1;
        full = (uint)(int)(short)PART(game_state,755270,2) <= path_node_count;
        if (full) goto done;
      }
      else {
        position.x = position.x + path_directions[direction].x;
        position.y = position.y + path_directions[direction].y;
      }
    }
    else {
      path_nodes[path_node_count + 2] = position;
      path_node_count = path_node_count + 1;
      full = (uint)(int)(short)PART(game_state,755270,2) <= path_node_count;
      if (full) goto done;
      _DAT_0064f488 = _DAT_0064f488 + 1;
      lands = false;
      if ((position.in_vehicle != 0) && (goal.in_vehicle == 0)) {
        shore[0] = (ushort)((byte)position.x & 0xfe) << 8;
        shore[1] = (ushort)((byte)position.y & 0xfe) << 8;
        if ((char)vehicle_can_land(DAT_0064f4a4,shore) != '\0') {
          i = 0;
          landing = &DAT_00651370;
          do {
            if ((*landing == (position.x & 0xfffffffe)) &&
               (landing[1] == (position.y & 0xfffffffe))) {
              lands = true;
              break;
            }
            i = i + 1;
            landing = (uint *)((int)landing + 10);
          } while (i < 8);
        }
      }
      if (lands) {
        path_nodes[path_node_count + 2] = position;
        arrived = true;
        path_node_count = path_node_count + 1;
        position = goal;
        goto done;
      }
      followers[0].position = position;
      followers[0].start = position;
      followers[0].points[0] = position;
      followers[0].points[1] = path_nodes[1];
      followers[0].count = 0;
      followers[0].turn = 1;
      followers[0].state = 3;
      followers[0].field_0xa42 = 1;
      followers[0].last_probe = 0;
      followers[0].vehicle = (T_object *)DAT_0064f4a4;
      followers[0].direction = direction - 1U & 3;
      followers[1].position = position;
      followers[1].start = position;
      followers[1].points[0] = position;
      followers[1].points[1] = path_nodes[1];
      followers[1].count = 0;
      followers[1].turn = -1;
      followers[1].state = 3;
      followers[1].field_0xa42 = 1;
      followers[1].last_probe = 0;
      followers[1].vehicle = (T_object *)DAT_0064f4a4;
      followers[1].direction = direction + 1U & 3;
      DAT_006513d9 = '\0';
      DAT_006513da = '\0';
      while( true ) {
        step_path_obstacle(0);
        step_path_obstacle(1);
        if ((DAT_006513d9 == '\0') &&
           ((followers[0].position.x != followers[1].position.x ||
            (followers[1].position.y != followers[0].position.y)))) {
          DAT_006513d9 = '\x01';
        }
        steps = steps + 2;
        if ((followers[0].state == 2) && (followers[1].state == 2)) {
          followers[0].state = 0;
          followers[1].state = 0;
          if ((followers[0].count + path_node_count < (uint)(int)(short)PART(game_state,755270,2))
             && (followers[1].count + path_node_count < (uint)(int)(short)PART(game_state,755270,2)
                )) {
            full = false;
          }
          else {
            full = true;
          }
          goto done;
        }
        if ((followers[0].state == 1) || (followers[1].state == 1)) break;
        if (step_limit < steps) goto done;
      }
      which = followers[0].state != 1;
      winner = followers + which;
      if (1 < winner->count) { /* drop points that repeat */
        left = winner->count - 1;
        from = winner->points + 2;
        to = from;
        repeated = false;
        for (; 0 < left; left = left + -1) {
          if ((from[1].x == from->x) && (from[1].y == from->y)) {
            repeated = true;
          }
          else {
            if (repeated) {
              *to = *from;
            }
            to = to + 1;
          }
          from = from + 1;
        }
        *to = *from;
        winner->count = to - winner->points - 1;
      }
      smooth_search_path(winner->points,0);
      followers[0].state = 0;
      followers[1].state = 0;
      if ((char)append_obstacle_path(which) != '\0') break;
      full = (uint)(int)(short)PART(game_state,755270,2) <= path_node_count;
      if (full) goto done;
    }
    arrived = (position.x == goal.x) && (position.y == goal.y);
    if ((arrived) || (step_limit < steps)) goto done;
  } while( true );
  position = path_nodes[path_node_count + 1];
  if (position.in_vehicle == 0) {
    arrived = (position.x == goal.x) && (position.y == goal.y);
  }
  else {
    arrived = (ABS(position.x - goal.x) < 2) && (ABS(position.y - goal.y) < 2);
  }
  if (arrived) {
done:
    _DAT_0064f48c = _DAT_0064f48c + steps;
    if (!arrived) {
      if (full) {
        DAT_0064f490 = DAT_0064f490 + 1;
      }
      return 2 - (uint)(DAT_006513da == '\0');
    }
    path_nodes[path_node_count + 2] = position;
    path_node_count = path_node_count + 1;
    return 0;
  }
  if (PART(game_state,755278,1) != '\0') {
    PART(game_state,755278,1) = PART(game_state,755278,1) + -1;
  }
  goto restart;
}
