#include "../original.h"

// 004623e0
/* Advance one of the ten computer tasks */

void step_computer_task(T_tribe *tribe)

{
  int iVar1;
  byte bVar2;
  uint uVar3;

  iVar1 = 0;
  do {
    if ((tribe->tasks[tribe->task_cursor].flags & 1) != 0) break;
    iVar1 = iVar1 + 1;
    bVar2 = tribe->task_cursor + 1;
    tribe->task_cursor = bVar2;
    if (bVar2 == 10) {
      tribe->task_cursor = 0;
    }
  } while (iVar1 < 10);
  if (iVar1 != 10) {
    uVar3 = (uint)tribe->task_cursor;
    switch(tribe->tasks[uVar3].type) {
    case 0:
      step_build_task(tribe,uVar3);
      break;
    case 1:
      step_timber_task(tribe,uVar3);
      break;
    case 2:
      step_computer_convert(tribe,uVar3);
      break;
    case 3:
      step_housing(tribe,uVar3);
      break;
    case 4:
      step_ghost_task(tribe,uVar3);
      break;
    case 5:
      step_converted_return(tribe,uVar3);
      break;
    case 6:
      step_training_task(tribe,uVar3);
      break;
    case 7:
      step_tower_task(tribe,uVar3);
      break;
    case 8:
      step_defense_task(tribe,uVar3);
      break;
    case 9:
      step_intruder_search(tribe,uVar3);
      break;
    case 0xb:
      step_computer_preacher(tribe,uVar3);
      break;
    case 0xd:
      step_spy_task(tribe,uVar3);
      break;
    case 0xe:
      step_shaman_spell_task(tribe,uVar3);
      break;
    case 0xf:
      step_patrol_task(tribe,uVar3);
      break;
    case 0x10:
      step_workshop_staffing(tribe,uVar3);
      break;
    case 0x11:
      step_fetch_person_task(tribe,uVar3);
      break;
    case 0x12:
      step_fetch_vehicle_task(tribe,uVar3);
      break;
    case 0x13:
      step_park_vehicle_task(tribe,uVar3);
      break;
    case 0x14:
      step_attack_task(tribe,uVar3);
      break;
    case 0x18:
      step_marker_task(tribe,uVar3);
      break;
    case 0x19:
      step_gather_task(tribe,uVar3);
      break;
    case 0x1a:
      step_worship_task(tribe,uVar3);
      break;
    case 0x1b:
      step_vehicle_patrol(tribe,uVar3);
      break;
    case 0x1c:
      step_shaman_guard_task(tribe,uVar3);
    }
  }
  bVar2 = tribe->task_cursor + 1;
  tribe->task_cursor = bVar2;
  if (bVar2 == 10) {
    tribe->task_cursor = 0;
  }
  return;
}
