// Pictures that fly to the control panel. The rules wait for them: when one arrives, its reward
// is given. All places are pixels of the original's screen. Drawing happens outside
#pragma once
#include "common.h"

enum { PAUSED = 2, NETWORK = 8 };  // session_flags

#define PLAN(flight, ...)                                         \
  do {                                                            \
    const T_flight_step steps[] = {__VA_ARGS__};                  \
    (flight)->steps = sizeof steps / sizeof *steps;               \
    for (int i = 0; i < (flight)->steps; i++) (flight)->plan[i] = steps[i]; \
    (flight)->next_step = 1;                                      \
  } while (0)
#define STEP(kind, frames) {kind, 0, frames}

SMALL void clear_record(void *record, int size)
{
  for (int i = 0; i < size; i++) ((uint8_t *)record)[i] = 0;
}

SMALL uint32_t cosmetic(void)
{
  uint32_t next = cosmetic_random * 0x24a1 + 0x24df;
  return cosmetic_random = next >> 13 | next << 19;
}

SMALL void show_panel(void) { change_display_setting(8, 0, -1); }
// A demo keeps the control panel away
SMALL void show_panel_to_player(void)
{
  if (!(demo_flags & 8)) show_panel();
}

SMALL int middle_x(void) { return (int16_t)(vconfig_struct_0088f004.view_x + vconfig_struct_0088f004.view_width / 2); }
SMALL int middle_y(void) { return (int16_t)(vconfig_struct_0088f004.view_y + vconfig_struct_0088f004.view_height / 2); }

SMALL void middle_of(int16_t *middle, const int32_t *place)
{
  middle[0] = place[0] + (place[2] - place[0]) / 2;
  middle[1] = place[1] + (place[3] - place[1]) / 2;
}

// Heading on the screen from one point to another
SMALL int heading_to(const int16_t *from, const int16_t *to)
{
  return calc_angle((int16_t)(to[0] - from[0]), -(int16_t)(to[1] - from[1])) & 0x7ff;
}

SMALL void play_sliding(int cue)
{
  int voice = play_sound(0, cue, 1);
  if (voice) slide_voice(voice, 0);
}

// The original draws the picture before it counts on, so the count alone does not tell what has
// been on the screen. Unused places in the record keep it for the interface: the number of the
// picture, 0 for none, and its place
#define SHOWN(picture) PART(*(picture), 4, 2)
#define SHOWN_PLACE(picture) PART(*(picture), 6, 4)

SMALL void show_arrival(const int16_t *place, int life)
{
  int shown = SHOWN(&arrival_picture), place_shown = SHOWN_PLACE(&arrival_picture);
  clear_record(&arrival_picture, sizeof arrival_picture);
  SHOWN(&arrival_picture) = shown;
  SHOWN_PLACE(&arrival_picture) = place_shown;
  arrival_picture.active = 1;
  show_panel_to_player();
  arrival_picture.x = place[0];
  arrival_picture.y = place[1];
  arrival_picture.frames = 6;
  arrival_picture.picture = 0x508;
  arrival_picture.life = life;
}

// The object that waits to give its reward
SMALL T_object *waiting_reward(uint16_t id)
{
  T_object *object = living(id);
  return object && object->class == 6 && object->model == 2 ? object : 0;
}
#define REWARD_TIMER(object) PART(*(object), 0x7a, 2)
