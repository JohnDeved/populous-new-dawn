#include "flights.h"

SMALL int row(uint32_t a, uint32_t b, uint32_t c, int x, int y, int z) { return (int)(a * x + b * y + c * z) >> 14; }

// Sum of the depths of the first three corners of a face that turns around its own middle
SMALL int face_depth(const T_objs0_struct *model, int number, const T_model_piece *piece, const T_matrix3x3 *view)
{
  const T_facs0_struct *face = &model->facs0_ptr[number];
  int count = face->num_points, depth = 0, middle[3] = {0}, corners[4][3];
  for (int i = 0; i < count; i++) {
    const T_pnts0_struct *point = &model->pnts0_ptr[(&face->point_1)[i]];
    corners[i][0] = point->x;
    corners[i][1] = point->y;
    corners[i][2] = point->z;
    for (int axis = 0; axis < 3; axis++) middle[axis] += corners[i][axis];
  }
  T_matrix3x3 turn;
  int turned = piece->angles[0] || piece->angles[1] || piece->angles[2];
  if (turned) {
    set_identity_matrix(&turn);
    rotate_matrix_y(piece->angles[0], &turn);
    rotate_matrix_x(piece->angles[1], &turn);
    rotate_matrix_z(piece->angles[2], &turn);
  }
  for (int i = 0; i < 3; i++) {
    int x = corners[i][0], y = corners[i][1], z = corners[i][2];
    if (turned) {
      int cx = middle[0] / count, cy = middle[1] / count, cz = middle[2] / count;
      int dx = x - cx, dy = y - cy, dz = z - cz;
      x = row(turn.a0, turn.a1, turn.a2, dx, dy, dz) + cx;
      y = row(turn.b0, turn.b1, turn.b2, dx, dy, dz) + cy;
      z = row(turn.c0, turn.c1, turn.c2, dx, dy, dz) + cz;
    }
    depth += row(view->c0, view->c1, view->c2, x, y, z);
  }
  return depth;
}

// Pieces leave when they turn away, at most four per frame. In the original the drawing does this
SMALL void let_pieces_leave(T_building_flight *flight)
{
  const T_objs0_struct *model = &objs0_mem[flight->model];
  int leaving = 0;
  T_matrix3x3 view;
  set_identity_matrix(&view);
  rotate_basis(&view, -flight->angle, 2);
  rotate_matrix_x(flight->pitch, &view);
  for (int i = 0; i < (int16_t)model->facs_num && leaving < 4; i++) {
    T_model_piece *piece = &flight->pieces[i];
    if (!(piece->flags & 2)) continue;
    int depth = 3000 + face_depth(model, i, piece, &view);
    if (piece->distance && depth <= piece->distance) {
      leaving++;
      piece->flags |= 4;
    }
    if (piece->distance < depth) piece->distance = depth;
  }
}

SMALL void turn_piece(T_model_piece *piece, int number, int first, int second, int third)
{
  piece->angles[0] = (number & 15) * first + piece->angles[0] + first & 0x7ff;
  piece->angles[2] = (number + 5 & 15) * second + piece->angles[2] + second & 0x7ff;
  piece->angles[1] = (number - 7 & 15) * third + piece->angles[1] + third & 0x7ff;
}

// The pieces fly to the button one after the other
SMALL void send_pieces(T_building_flight *flight, int frames, int length)
{
  int all_gone = 1;
  if (frames == 0)
    for (int i = 0; i < flight->piece_count; i++) {
      flight->pieces[i].flags |= 2;
      flight->pieces[i].distance = -0x4000;
    }
  for (int i = 0; i < flight->piece_count; i++) {
    T_model_piece *piece = &flight->pieces[i];
    if (!(piece->flags & 1) && piece->flags & 4) {
      piece->flags = piece->flags & ~2 | 1;
      piece->heading = flight->angle;
      piece->frames_left = 10;
    }
    if (piece->flags & 1) {
      turn_piece(piece, i, 8, 8, 8);
      if (piece->frames_left) piece->frames_left--;
    } else {
      all_gone = 0;
    }
  }
  if (flight->piece_count <= 0 && !flight->all_gone) stop_object_sound(0xcd, 0);
  if (all_gone && !flight->all_gone) {
    flight->all_gone = 1;
    if (flight->light) {
      reward_light.next_step = 1;
      reward_light.step = 2;
    }
    if (flight->frames <= length - 10) flight->frames = length - 10;
  }
  if (frames == 4) show_arrival(flight->target, 100);
  if (frames == 12) stop_object_sound(0xce, 0);
  if (frames % 20 == 10) start_arrival_light(flight->target[0], flight->target[1]);
  if (frames == 30 && !(session_flags & NETWORK)) {
    // The number that start_reward_sparkles has cleared, so nothing waits for the building
    T_object *reward = waiting_reward(reward_sparkles.reward);
    if (reward && REWARD_TIMER(reward)) REWARD_TIMER(reward) = 1;
  }
}

SMALL void break_up(T_building_flight *flight, int first, int left, int length)
{
  if (first) {
    play_sliding(0xce);
    flight->spin = 0x38;
    flight->spread = 0;
    flight->spread_speed = 0x578 / length;
    return;
  }
  flight->spread += (700 - flight->spread) / left;
  flight->size += (0x28 - flight->size) / left;
  flight->now_x += (flight->centre[0] - flight->now_x) / left;
  flight->now_y += (flight->centre[1] - flight->now_y) / left;
  flight->pitch += (0x7a4 - flight->pitch) / left;
}

SMALL void come_together(T_building_flight *flight, int left)
{
  flight->spin += (0x38 - flight->spin) / left;
  for (int i = 0; i < flight->piece_count; i++) {
    T_model_piece *piece = &flight->pieces[i];
    piece->distance -= piece->distance / left;
    for (int axis = 0; axis < 3; axis++)
      piece->angles[axis] = piece->angles[axis] + (0x800 - piece->angles[axis]) / left & 0x7ff;
    piece->frames_left = 0;
    piece->heading -= piece->heading / left;
  }
}

// 004839f0
/* The building breaks up, comes together and flies to its button in pieces. True: it is over */
int step_building_reward_flight(T_building_flight *flight)
{
  int first = 0, whole = 0, scatter = 0;
  if (flight->next_step) {
    if (flight->step == 0 && flight->light) start_reward_light(flight->light, middle_x(), middle_y());
    first = 1;
    flight->next_step = 0;
    flight->frames = 0;
    if (++flight->step >= flight->steps) return 1;
  }
  if (!(session_flags & PAUSED)) {
    const T_flight_step *step = &flight->plan[flight->step];
    int left = step->frames - flight->frames + 1;
    switch (step->kind) {
    case 2:
      break_up(flight, first, left, step->frames);
      scatter = 1;
      break;
    case 3:
      flight->spread += flight->spread_speed;
      flight->spread_speed = flight->spread_speed * 20 / 32;
      scatter = 1;
      break;
    case 4:
      come_together(flight, left);
      break;
    case 5:
      if (first) flight->spin = 0xb6;
      flight->spin -= 8;
      whole = 1;
      break;
    case 6:
      if (first) {
        play_sliding(0xcd);
        show_panel();
        show_buildings_tab();
      }
      if (flight->frames < 12) whole = 1;
      else send_pieces(flight, flight->frames - 12, step->frames);
      if (flight->spin > -0x111) flight->spin -= 6;
      if (flight->frames >= step->frames) {
        demo_panel_frames = 4;
        start_arrival_light(flight->target[0], flight->target[1]);
        show_arrival(flight->target, 4);
      }
    }
    if (step->kind >= 1 && step->kind <= 6 && flight->frames >= step->frames) flight->next_step = 1;
    flight->frames++;
    flight->angle = flight->spin + flight->angle & 0x7ff;
    if (scatter)
      for (int i = 0; i < flight->piece_count; i++) {
        T_model_piece *piece = &flight->pieces[i];
        piece->distance = flight->spread;
        turn_piece(piece, i, 2, 1, 2);
        piece->heading = piece->frames_left + piece->heading & 0x7ff;
      }
  }
  if (!whole) let_pieces_leave(flight);
  return 0;
}
