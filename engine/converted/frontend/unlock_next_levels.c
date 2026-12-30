#include "star_map.h"

enum { WON_THE_LEVEL = 0x2000000 };  // session_flags
enum { STAR_MAP = 10, CREDITS = 12 };

SMALL int first_unwon(int from, int to)
{
  for (int level = from; level <= to; level++)
    if (!is_level_won(level)) return level;
  return 0;
}

// The level that follows a won one. The last planets have moons: 16 and 17 lead to 20, 18 and 19 to 21
SMALL int next_level(int level)
{
  if (level <= 15) {
    int next = first_unwon(level + 1, 16);
    if (next) {
      if (next == 16)
        for (int moon = 16; moon <= 19; moon++) open_level(moon);
      open_level(next);
      return next;
    }
    level = 16;
  }
  while (level <= 21) {
    if (level <= 19) {
      int next = first_unwon(16, 19);
      for (int moon = 16; moon <= (next ? next : 19); moon++) open_level(moon);
      if (next) return next;
    }
    int next = first_unwon(20, 21);
    if (!next) {
      level = 22;
    } else {
      int moon = next == 20 ? 16 : 18;
      if (is_level_won(moon) && is_level_won(moon + 1)) return next;
      level = 16;
    }
  }
  int next = first_unwon(level, SUN_LEVEL) ?: SUN_LEVEL;
  open_level(next);
  return next;
}

// 00412960
/* After a mission: open the levels that follow a won one, and go to the star map or the credits */
void unlock_next_levels(int left)
{
  if (session_flags & WON_THE_LEVEL) {
    int level = star_map_bodies[star_map_body].level;
    if (level == 24) {
      play_video(s_FMV_outro_tgq_00599bb4, 1, 0, 0, music_volume);
    } else if (level == SUN_LEVEL) {
      star_map_flags = 0;
      load_level_flags |= 0x80000;
      set_interface_state_2_3(CREDITS);
      return;
    }
    star_map_next = star_map_body_of(next_level(level));
  } else {
    if (!left) play_video(s_FMV_pop3mask_tgq_00599ba0, 1, 0, 0, music_volume);
    select_first_unwon_level();
  }
  if (is_level_won(16) && is_level_won(17)) open_level(20);
  if (is_level_won(18) && is_level_won(19)) open_level(21);
  star_map_flags = 0;
  set_interface_state_2_3(STAR_MAP);
}
