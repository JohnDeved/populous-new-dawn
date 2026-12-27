#include "../original.h"

// 004f0de0
/* Forget the alarm about an enemy in a tower's sight */

void clear_tower_alarm(void)

{
  tower_alarm_cell = 0xffffffff;
  tower_alarm_enemy = 0;
  tower_alarm_tower = 0;
  tower_alarm_turns = 0;
  return;
}
