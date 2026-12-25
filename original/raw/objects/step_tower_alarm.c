#include "../original.h"

// 004f0e00
/* Alarm about an enemy in a tower's sight: drop a dead target, count down, play its sound */

void step_tower_alarm(void)

{
  char cVar1;

  if ((DAT_008922dc != 0) &&
     (((((*(byte *)(DAT_008922dc + 0xc) & 1) != 0 ||
        (cVar1 = *(char *)(DAT_008922dc + 0x2c), cVar1 == '\x19')) || (cVar1 == '\x1d')) ||
      (cVar1 == '\x17')))) {
    DAT_0089c6a1 = 0xffffffff;
    DAT_008922dc = 0;
    DAT_008922e0 = 0;
    DAT_0089c6a5 = 0;
  }
  if ((DAT_008922e0 != 0) &&
     ((((*(byte *)(DAT_008922e0 + 0xc) & 1) != 0 || (*(char *)(DAT_008922e0 + 0x2c) != '\x02')) ||
      (*(char *)(DAT_008922e0 + 0xa6) == '\0')))) {
    DAT_0089c6a1 = 0xffffffff;
    DAT_008922dc = 0;
    DAT_008922e0 = 0;
    DAT_0089c6a5 = 0;
  }
  if ((DAT_0089c6a5 != 0) && (DAT_0089c6a5 = DAT_0089c6a5 + -1, DAT_0089c6a5 < 1)) {
    DAT_008922dc = 0;
    DAT_008922e0 = 0;
    DAT_0089c6a1 = 0xffffffff;
    DAT_0089c6a5 = 0;
  }
  if (-1 < (int)DAT_0089c6a1) {
    if ((1 << (player_tribe + 4U & 0x1f) &
        (uint)(&game_state.cells[0].category)
              [((DAT_0089c6a1 & 0xfe) * 2 | DAT_0089c6a1 & 0xfe00) * 4]) == 0) {
      if (((game_state.turn & 0x1f) == 0) && (sound_cues[0x23].playing == 0)) {
        play_sound(0,0x23,1);
      }
    }
    else if (((((game_state.turn & 0x1f) == 0) || ((game_state.turn + 4 & 0x1f) == 0)) ||
             ((game_state.turn + 8 & 0x1f) == 0)) || ((game_state.turn + 0xc & 0x1f) == 0)) {
      play_sound(0,0x23,1);
      return;
    }
  }
  return;
}
