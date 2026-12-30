#include "../original.h"

// 0047b460
/* WARNING: Removing unreachable block (ram,0x0047b65b) */
/* WARNING: Removing unreachable block (ram,0x0047b680) */
/* WARNING: Removing unreachable block (ram,0x0047ba64) */
/* WARNING: Removing unreachable block (ram,0x0047ba89) */
/* WARNING: Removing unreachable block (ram,0x0047bb35) */
/* WARNING: Removing unreachable block (ram,0x0047bb5a) */
/* WARNING: Recovered jumptable eliminated as dead code */
/* Click on an info panel: select or visit the pointed entry, unload a vehicle, dismantle a building
    */

undefined1 click_info_panel(int param_1,byte param_2,int param_3)

{
  T_order *order;
  byte bVar1;
  ushort uVar2;
  ushort uVar3;
  T_object *poVar4;
  bool bVar5;
  bool bVar6;
  bool bVar7;
  char cVar8;
  undefined1 uVar10;
  int iVar9;
  undefined1 uVar13;
  uint uVar11;
  T_object *poVar12;
  T_object *poVar14;
  uint uVar15;
  uint uVar16;
  bool bVar17;
  struct __attribute__((packed)) { undefined4 local_8; int local_4; } frame_8;

  poVar14 = (T_object *)0x0;
  uVar15 = 0;
  bVar17 = false;
  bVar6 = false;
  bVar7 = false;
  if (entry_pointed == '\0') {
    entry_pressed = 0;
    return 0;
  }
  if (param_3 != 0) {
    entry_pressed = 0;
    return 1;
  }
  if ((param_1 != 0xf0) && (param_1 != 0xf1)) {
    entry_pressed = 0;
    return 1;
  }
  entry_pressed = 1;
  poVar4 = object_by_id[entry_object];
  switch(poVar4->class) {
  case 1:
    if (param_1 != 0xf1) goto sw_0047b4e3_caseD_3;
    order = game_state.orders + *(ushort *)(&poVar4->field_0x8b + entry_number * 2);
    poVar14 = (T_object *)order_target_object(order);
    if (poVar14 == (T_object *)0x0) {
      cVar8 = order_target_position(order,&frame_8.local_8);
      bVar17 = cVar8 != '\0';
      bVar7 = bVar17;
      if ((order->command == 0xb) || (order->command == 0x19)) {
        uVar10 = (undefined1)((uint)frame_8.local_8 >> 8);
        uVar13 = (undefined1)((uint)frame_8.local_8 >> 0x18);
        poVar14 = (T_object *)0x0;
        for (poVar4 = object_by_id
                      [(short)(&game_state.cells[0].first_object)
                              [((CONCAT11(uVar13,uVar10) & 0xfe) * 2 |
                               CONCAT11(uVar13,uVar10) & 0xfe00) * 2]]; poVar4 != (T_object *)0x0;
            poVar4 = object_by_id[poVar4->cell_next]) {
          if (poVar14 != (T_object *)0x0) goto LAB_0047b5c4;
          if ((poVar4->class == 10) && (poVar4->model == 0x10)) {
            poVar14 = poVar4;
          }
        }
        if (poVar14 != (T_object *)0x0) {
LAB_0047b5c4:
          bVar6 = true;
        }
      }
      goto sw_0047b4e3_caseD_3;
    }
    break;
  case 2:
  case 4:
  case 5:
  case 9:
    if ((poVar4->class == 2) &&
       (iVar9 = find_building_attacker(poVar4,(int)player_tribe), iVar9 != 0)) {
      poVar14 = object_by_id[entry_number];
      if (param_1 == 0xf0) {
        bVar1 = poVar14->field_0x7a;
        uVar2 = poVar4->x;
        uVar3 = poVar4->y;
        uVar15 = (uint)(byte)player_tribe;
        if (((session_flags & 0x800) == 0) && (temp_tribe_command_buffer[uVar15].command == 0)) {
          temp_tribe_command_buffer[uVar15].command = 0x77;
          temp_tribe_command_buffer[uVar15].arg1 = (uint)((bVar1 & 0x80) == 0);
          temp_tribe_command_buffer[uVar15].arg2 =
               CONCAT11((char)(uVar3 >> 8),(char)(uVar2 >> 8)) & 0xfefe;
        }
        play_sound(0,0x6a,1);
      }
      else {
        PART(frame_8.local_8,0,2) = poVar14->x;
        PART(frame_8.local_8,2,2) = poVar14->y;
        bVar6 = true;
        bVar17 = true;
      }
      goto sw_0047b4e3_caseD_3;
    }
    if (entry_number < 0) {
      if (param_1 != 0xf0) {
        entry_pressed = 0;
        goto sw_0047b4e3_caseD_3;
      }
      if (entry_number != -1) {
        if ((entry_number == -2) &&
           (cVar8 = vehicle_unload_ready((T_vehicle *)object_by_id[entry_object],'\x01','\x01'),
           cVar8 != '\0')) {
          play_sound(0,0x6a,1);
          uVar15 = (uint)(byte)player_tribe;
          uVar11 = (uint)entry_object;
          if (((session_flags & 0x800) == 0) && (temp_tribe_command_buffer[uVar15].command == 0)) {
            temp_tribe_command_buffer[uVar15].command = 0x60;
            temp_tribe_command_buffer[uVar15].arg1 = uVar11;
            temp_tribe_command_buffer[uVar15].arg2 = 1;
          }
        }
        goto sw_0047b4e3_caseD_3;
      }
      poVar12 = poVar4;
      if (poVar4->class == 9) {
        poVar12 = (T_object *)0x0;
        if (((*(ushort *)&poVar4->field_0x92 != 0) &&
            (poVar4 = object_by_id[*(ushort *)&poVar4->field_0x92], (poVar4->flags2 & 1) == 0)) &&
           (poVar4->class != 0)) {
          poVar12 = poVar4;
        }
      }
      if (poVar12 == (T_object *)0x0) goto sw_0047b4e3_caseD_3;
      play_sound(0,0x6a,1);
      uVar2 = *(ushort *)&poVar12->field_0x9c;
      set_tribe_command(player_tribe,0x40,(uint)((uVar2 & 0x8000) == 0),(uint)poVar12->id);
      goto sw_0047b4e3_caseD_3;
    }
    switch(poVar4->class) {
    case 2:
      uVar15 = (uint)*(short *)(&poVar4->field_0x86 + entry_number * 2);
      break;
    case 4:
      uVar15 = (uint)*(ushort *)(&poVar4->field_0x7a + entry_number * 2);
      break;
    case 5:
      frame_8.local_4 = (int)entry_number;
      iVar9 = next_worshipper(poVar4,&frame_8.local_4,player_tribe);
      if (iVar9 != 0) {
        uVar15 = (uint)*(ushort *)(iVar9 + 0x24);
      }
      break;
    case 9:
      uVar15 = (uint)*(ushort *)(&poVar4->field_0x6a + entry_number * 2);
    }
    if (uVar15 == 0) goto sw_0047b4e3_caseD_3;
    if (param_1 != 0xf0) {
      if (param_1 == 0xf1) {
        poVar14 = object_by_id[uVar15];
        PART(frame_8.local_8,0,2) = poVar14->x;
        PART(frame_8.local_8,2,2) = poVar14->y;
        bVar6 = true;
        if (poVar4->class != 4) {
          bVar17 = true;
        }
      }
      goto sw_0047b4e3_caseD_3;
    }
    if ((param_2 & 1) == 0) {
      set_tribe_command(player_tribe,0x2a,6,uVar15);
    }
    else {
      bVar1 = object_by_id[uVar15]->field_0x7a;
      set_tribe_command(player_tribe,poVar4->class == 5 ? 0x71 : 0x61,(uint)((bVar1 & 0x80) == 0),(uint)entry_object);
    }
    play_sound(0,0x6a,1);
  default:
    goto sw_0047b4e3_caseD_3;
  case 10:
    poVar14 = object_by_id[entry_number];
    if (param_1 == 0xf0) {
      bVar1 = poVar14->field_0x7a;
      uVar2 = poVar4->x;
      uVar3 = poVar4->y;
      uVar15 = (uint)(byte)player_tribe;
      if (((session_flags & 0x800) == 0) && (temp_tribe_command_buffer[uVar15].command == 0)) {
        temp_tribe_command_buffer[uVar15].command = 0x66;
        temp_tribe_command_buffer[uVar15].arg1 = (uint)((bVar1 & 0x80) == 0);
        temp_tribe_command_buffer[uVar15].arg2 =
             CONCAT11((char)(uVar3 >> 8),(char)(uVar2 >> 8)) & 0xfefe;
      }
      play_sound(0,0x6a,1);
      goto sw_0047b4e3_caseD_3;
    }
  }
  PART(frame_8.local_8,0,2) = poVar14->x;
  PART(frame_8.local_8,2,2) = poVar14->y;
  bVar17 = true;
  bVar6 = true;
sw_0047b4e3_caseD_3:
  if (bVar17) {
    play_sound(0,0x6a,1);
    request_camera_focus(&frame_8.local_8,0xffffffff,0);
  }
  if (bVar6) {
    open_held_info_panel(poVar14,1);
    bVar7 = false;
  }
  if (bVar7) {
    mark_inspected_place(&frame_8.local_8,0);
  }
  return 1;
}
