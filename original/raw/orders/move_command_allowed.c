#include "../original.h"

// 004380f0
/* Test whether a move target is allowed */

byte move_command_allowed(void)

{
  uint uVar1;
  T_object *poVar2;
  uint uVar3;
  char cVar4;
  int iVar5;
  int iVar6;
  T_object *poVar7;
  uint uVar8;
  uint uVar9;
  byte bStack_d;
  ushort local_8;
  ushort uStack_6;
  undefined2 local_4;

  uVar3 = click_context;
  iVar5 = (int)player_tribe;
  click_allowed = 0;
  uVar8 = (uint)click_choices[click_choice];
  switch(uVar8) {
  case 1:
  case 2:
    click_allowed = 1;
    break;
  default:
    if (click_context == 0) break;
    click_argument = click_cell_object;
    uVar1 = order_types[uVar8].flags;
    if (((uVar1 & 1) != 0) && ((click_context & 1) != 0)) {
      click_allowed = 1;
    }
    if (((uVar1 & 4) != 0) && ((click_context & 1) != 0)) {
      click_allowed = 1;
    }
    if (((uVar1 & 0x40) != 0) && ((click_context & 0x10) != 0)) {
      click_allowed = 1;
    }
    uVar9 = uVar1 & 2;
    if ((uVar9 != 0) && ((click_context & 4) != 0)) {
      click_allowed = 1;
      click_argument = click_pointed_object;
    }
    if (uVar9 == 0) {
LAB_0043820d:
      if (uVar9 != 0) {
        if (((((click_context & 0x800) != 0) && (object_by_id[click_cell_object] != (T_object *)0x0))
            && (iVar6 = vault_trigger(object_by_id[click_cell_object]), iVar6 != 0)) &&
           (((game_state.tribes[iVar5].selected_models & 0x80) != 0 ||
            (((*(byte *)(iVar6 + 0x6d) & 0x10) == 0 && (*(char *)(iVar6 + 0x68) != '\x03')))))) {
          click_allowed = 1;
          click_argument = click_cell_object;
        }
        goto LAB_00438264;
      }
    }
    else {
      if ((click_context & 0x20000) != 0) {
        click_allowed = 1;
        click_argument = click_pointed_object;
      }
      if (uVar9 != 0) {
        if ((click_context & 0x40000) != 0) {
          click_allowed = 1;
          click_argument = click_pointed_object;
        }
        goto LAB_0043820d;
      }
LAB_00438264:
      if (((uVar9 != 0) && ((uVar3 & 0x80000) != 0)) &&
         ((iVar6 = vault_trigger(object_by_id[click_cell_object]), iVar6 != 0 &&
          (((*(byte *)(iVar6 + 0x6d) & 1) != 0 &&
           ((game_state.tribes[iVar5].selected_models & 0x80) != 0)))))) {
        click_allowed = 1;
        click_argument = click_cell_object;
      }
    }
    if (((uVar1 & 0x800) != 0) && ((uVar3 & 1) != 0)) {
      click_allowed = 1;
      iVar6 = game_state.tribes[iVar5].staged_count * 0x10;
      click_argument = (int)(char)staged_extents[iVar6] << 8 | (int)(char)staged_extents[iVar6 + 1];
    }
    if ((uVar1 & 0x200) != 0) {
      if (((uVar3 & 4) != 0) && (object_by_id[click_pointed_object]->tribe != player_tribe)) {
        click_allowed = 1;
        click_argument = click_pointed_object;
      }
      if (((click_allowed == 0) && ((uVar3 & 0x20) != 0)) && ((uVar3 & 0x80) == 0)) {
        click_allowed = 1;
        click_argument = click_cell_object;
      }
    }
    switch(uVar8) {
    case 3:
      bStack_d = (byte)(DAT_00895e8e >> 8) & 0xfe;
      local_8 = ((DAT_00895e8e & 0xfe) + 1) * 0x100;
      uStack_6 = (bStack_d + 1) * 0x100;
      iVar6 = calc_point_height(local_8,uStack_6);
      local_4 = (undefined2)iVar6;
      if ((game_state.tribes[player_tribe].flags & 0x20) == 0) {
        cVar4 = standing_collision(&local_8,'\x01');
        if (cVar4 != '\0') {
          if (cVar4 == '\x04') {
            if ((game_state.tribes[iVar5].flags & 0x40) == 0) {
              click_allowed = 0;
            }
          }
          else {
            click_allowed = 0;
          }
        }
      }
      else {
        cVar4 = standing_collision(&local_8,'\0');
        if (cVar4 != '\0') {
          click_allowed = 0;
        }
      }
      break;
    case 6:
      if (((uVar3 & 2) == 0) || ((uVar3 & 0x80) == 0)) {
        click_allowed = 0;
      }
      break;
    case 7:
      if ((uVar3 & 8) == 0) {
        click_allowed = 0;
      }
      else {
        poVar7 = (T_object *)0x0;
        if ((((short)click_pointed_object != 0) &&
            (poVar2 = object_by_id[click_pointed_object & 0xffff], (poVar2->flags2 & 1) == 0)) &&
           (poVar2->class != 0)) {
          poVar7 = poVar2;
        }
        if (poVar7 == (T_object *)0x0) {
          click_argument = 0;
        }
        else if ((unit_type_array_scenery[poVar7->model].flags & 0x10) == 0) {
          click_argument = 2;
        }
        else {
          click_argument = 1;
        }
      }
      break;
    case 8:
      if (((uVar3 & 0x20) == 0) || ((uVar3 & 0x80) == 0)) {
        click_allowed = 0;
      }
      break;
    case 10:
      if (((uVar3 & 0x60) == 0) || ((uVar3 & 0x80) == 0)) {
        click_allowed = 0;
      }
      break;
    case 0xb:
      if ((uVar3 & 0x1000) == 0) {
        click_allowed = 0;
      }
      else if ((uVar3 & 0x800000) == 0) {
        click_allowed = 0;
      }
      break;
    case 0xd:
      if ((uVar3 & 8) == 0) {
        click_allowed = 0;
      }
      break;
    case 0xf:
      if (((uVar3 & 0x62) == 0) || ((uVar3 & 0x80) != 0)) {
        click_allowed = 0;
      }
      break;
    case 0x11:
      if ((uVar3 & 0xa2) != 0) {
        click_allowed = 0;
      }
      break;
    case 0x14:
      if ((uVar3 & 0x200) == 0) {
        click_allowed = 0;
      }
      break;
    case 0x16:
      if ((uVar3 & 0x400) == 0) {
        click_allowed = 0;
      }
      break;
    case 0x1a:
      click_allowed = 0;
      break;
    case 0x1b:
      if ((uVar3 & 0x800) == 0) {
        click_allowed = 0;
      }
    }
    break;
  case 0x10:
    if (DAT_005cae80 == -1) break;
    click_argument = (uint)DAT_005cae80;
    goto LAB_00438613;
  case 0x17:
    click_allowed = 1;
    break;
  case 0x22:
    if (DAT_005cae74 == 0) break;
    click_argument = (uint)DAT_005cae74;
LAB_00438613:
    click_allowed = 1;
  }
  iVar5 = pointer_on_hud();
  if (((iVar5 != 0) && (uVar8 != 0x10)) && (uVar8 != 0x22)) {
    click_allowed = 0;
  }
  return click_allowed;
}
