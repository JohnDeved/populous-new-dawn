// What the original changes in the state while it draws a model. The picture itself is outside
#pragma once
#include "../original.h"

// Bits of flags3: splashes on the water, dust on the ground, and moves smoothly between turns
enum { SPLASHES = 0x200000, DUST = 0x400000, SMOOTH = 0x100 };

/* A blast shakes a model for three pictures */
static inline void count_wobble(T_object *object)
{
  if (object->recovery_counter && (int8_t)++object->recovery_counter > 4) object->recovery_counter = 0;
}

/* The part of a turn's way that the picture shows */
static inline short way_shown(const T_object *object, short way)
{
  if (!(object->flags3 & SMOOTH) || session_flags & 2 || !frames_last_second) return -way;
  int pictures = frame_counter - object->visit_stamp;
  return way * (turns_last_second * pictures) / (int)frames_last_second - way;
}

/* Where the picture shows a thing between two turns */
static inline T_position place_shown(const T_object *object)
{
  return (T_position){object->x + way_shown(object, object->velocity_x),
                      object->y + way_shown(object, object->velocity_y),
                      object->height + way_shown(object, object->velocity_height)};
}

/* Put an effect at a place, unless one is there. Returns 1 if it came */
static inline int put_effect(byte model, T_position *place, int short_lived, int8_t bias)
{
  if (effect_at_point(&place->x, model)) return 0;
  if (short_lived && !secondary_pool_has_room(7, model)) return 0;
  T_object *effect =
      short_lived ? create_secondary_object(7, model, 0, place) : create_object(7, model, 0, place);
  if (!effect) return 0;
  effect->flags3 |= 0x400;
  effect->morph = bias;
  return 1;
}

/* Splashes or dust at up to two low points of a model in this picture. It stands at `standing`, and
   its points on the ground if `follows`. The effects go to `shown`, the place between two turns */
static inline void splash(T_object *object, uint scale, T_position standing, T_position shown, int follows)
{
  if (!(object->flags3 & (SPLASHES | DUST))) return;
  int dust = !(object->flags3 & SPLASHES);
  T_objs0_struct *model = objs0_mem + (short)object->sprite;
  ushort angle = object->angle + way_shown(object, object->angle_change) & 0x7ff;
  ushort tilt = *(ushort *)&object->field_0x6c, roll = *(ushort *)&object->field_0x6e;
  T_matrix3x3 m;
  set_identity_matrix(&m);
  if (object->render_flags & 0x20) {
    if (object->angle) rotate_basis(&m, -angle, 2);
  } else if (angle || tilt || roll) {
    rotate_matrix_y(angle, &m);
    rotate_matrix_x(tilt, &m);
    rotate_matrix_z(roll, &m);
  }

  short ground = dust ? calc_point_height(shown.x, shown.y) : 0;
  // In a game with others all splashes are short-lived
  int short_lived = dust || session_flags & 8 || demo_flags & 0x10;
  for (int i = 0, made = 0; i < (short)model->pnts_num && made < 2; i++) {
    if (frame_counter + i & 1) continue;
    T_pnts0_struct *point = model->pnts0_ptr + i;
    int x = (int)(point->x * scale) >> 8, y = (int)(point->y * scale) >> 8, z = (int)(point->z * scale) >> 8;
    int right = (int)(m.a0 * x + m.a1 * y + m.a2 * z) >> 14;
    int up = (int)(m.b0 * x + m.b1 * y + m.b2 * z) >> 14;
    int away = (int)(m.c0 * x + m.c1 * y + m.c2 * z) >> 14;
    ushort at_x = standing.x + right * 2, at_y = standing.y + away * 2;
    if (follows && game_state.cells[(at_y >> 9) * 128 + (at_x >> 9)].flags & 0x20000)
      up += (short)calc_point_height(at_x, at_y);
    else
      up += standing.height;

    T_position place = {shown.x + right * 2, shown.y + away * 2, dust ? ground - 32 : 0};
    if (dust) {
      if (up - ground > -300 && up - ground < 1) made += put_effect(0x33, &place, 1, -0x18);
    } else if (up > -180 && up < 16 && !terrain_supports_person(&place.x)) {
      made += put_effect(0x41, &place, short_lived, -0x20);
    }
  }
}
