#include "../original.h"

// 004f0e00
/* Alarm about an enemy in a tower's sight: drop a dead target, count down, play its sound */

void step_tower_alarm(void)

{
  char cVar1;

  if ((tower_alarm_enemy != 0) &&
     (((((*(byte *)(tower_alarm_enemy + 0xc) & 1) != 0 ||
        (cVar1 = *(char *)(tower_alarm_enemy + 0x2c), cVar1 == '\x19')) || (cVar1 == '\x1d')) ||
      (cVar1 == '\x17')))) {
    tower_alarm_cell = 0xffffffff;
    tower_alarm_enemy = 0;
    tower_alarm_tower = 0;
    tower_alarm_turns = 0;
  }
  if ((tower_alarm_tower != 0) &&
     ((((*(byte *)(tower_alarm_tower + 0xc) & 1) != 0 || (*(char *)(tower_alarm_tower + 0x2c) != '\x02')) ||
      (*(char *)(tower_alarm_tower + 0xa6) == '\0')))) {
    tower_alarm_cell = 0xffffffff;
    tower_alarm_enemy = 0;
    tower_alarm_tower = 0;
    tower_alarm_turns = 0;
  }
  if ((tower_alarm_turns != 0) && (tower_alarm_turns = tower_alarm_turns + -1, tower_alarm_turns < 1)) {
    tower_alarm_enemy = 0;
    tower_alarm_tower = 0;
    tower_alarm_cell = 0xffffffff;
    tower_alarm_turns = 0;
  }
  if (-1 < (int)tower_alarm_cell) {
    if ((1 << (player_tribe + 4U & 0x1f) &
        (uint)(&game_state.cells[0].category)
              [((tower_alarm_cell & 0xfe) * 2 | tower_alarm_cell & 0xfe00) * 4]) == 0) {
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
