#include "../original.h"

// 004c24f0
/* Range and ground checks for a spell target */

int spell_target_allowed(char param_1,char param_2,int param_3,short *param_4,int param_5)

{
  sbyte sVar1;
  T_person *ppVar2;
  uint uVar3;
  bool bVar4;
  int iVar5;
  int iVar6;
  int iVar7;
  int iVar8;
  undefined2 local_12;
  struct __attribute__((packed)) { ushort local_10; ushort local_e; short local_c; undefined2 local_a; short local_8; undefined2 local_6; char tail[4]; } frame_10;

  iVar5 = (int)param_1;
  iVar8 = -1;
  if (param_3 < 1) {
    return -1;
  }
  if ((param_2 != '\0') && (iVar6 = pointer_on_hud(), iVar6 != 0)) {
    return -1;
  }
  if ((((byte)game_state.game_flags & 0x20) != 0) && (spell_table[param_3].shaping_max_stock != 0))
  {
    iVar6 = 1;
    iVar8 = spell_range((T_object *)0x0,param_1,(byte)param_3);
    frame_10.local_10 = game_state.tribes[iVar5].start_x;
    frame_10.local_e = game_state.tribes[iVar5].start_y;
    if (param_3 == 0xc) {
      sky_shot_start(player_tribe * 0xc65 + 0x89d1c8,&frame_10.local_8);
      frame_10.local_c = frame_10.local_8;
      frame_10.local_a = frame_10.local_6;
      iVar5 = calc_distance_toroidal((short *)&frame_10.local_10,&frame_10.local_c);
      if ((iVar8 < iVar5) ||
         (iVar5 = calc_distance_toroidal((short *)&frame_10.local_10,param_4), iVar8 < iVar5)) {
        return -2;
      }
    }
    else {
      iVar5 = calc_distance_toroidal((short *)&frame_10.local_10,param_4);
      if (iVar8 < iVar5) {
        iVar6 = -2;
      }
    }
    return iVar6;
  }
  ppVar2 = game_state.tribes[iVar5].shaman;
  if ((ppVar2 == (T_person *)0x0) || (uVar3 = ppVar2->flags2, (uVar3 & 1) != 0)) {
    if ((game_state.tribes[iVar5].flags & 0x80000) == 0) goto LAB_004c2702;
  }
  else {
    sVar1 = ppVar2->tribe;
    if ((game_state.tribes[sVar1].flags & 0x80000) != 0) goto LAB_004c26b8;
    if ((ppVar2->state == 0x16) || (ppVar2->state == 3)) {
      bVar4 = false;
    }
    else if (game_state.tribes[sVar1].cast_cooldown == 0) {
      if (game_state.tribes[sVar1].player_type == 1) {
        if (((uVar3 & 3) == 0) && ((ppVar2->flags4 & 0x400) == 0)) {
          if (game_state.tribes[sVar1].spell_delay == 0) goto LAB_004c26b8;
          bVar4 = false;
        }
        else {
          bVar4 = false;
        }
      }
      else if (((uVar3 & 3) == 0) && ((ppVar2->flags4 & 0x400) == 0)) {
LAB_004c26b8:
        bVar4 = true;
      }
      else {
        bVar4 = false;
      }
    }
    else {
      bVar4 = false;
    }
    if (!bVar4) goto LAB_004c2702;
    iVar8 = -2;
    iVar6 = spell_range((T_object *)ppVar2,param_1,(byte)param_3);
    iVar7 = calc_distance_toroidal((short *)&(game_state.tribes[iVar5].shaman)->x,param_4);
    if (iVar6 < iVar7) goto LAB_004c2702;
  }
  iVar8 = 1;
LAB_004c2702:
  if ((0 < iVar8) && (param_3 == 0xc)) {
    iVar8 = -3;
    local_12 = CONCAT11((char)((ushort)param_4[1] >> 8),(char)((ushort)*param_4 >> 8));
    iVar6 = ((local_12 & 0xfe) * 2 | local_12 & 0xfe00) * 4;
    if ((game_state.tribes[iVar5].flags & 0x80000) == 0) {
      if (param_5 != 0) {
        if ((terrain_categories[(&game_state.cells[0].category)[iVar6] & 0xf].kind & 2) != 0) {
          show_hint(0x8000,0x255);
        }
        ppVar2 = game_state.tribes[iVar5].shaman;
        if ((ppVar2->vehicle == 0) || (bVar4 = true, (ppVar2->flags4 & 0x2000000) == 0)) {
          bVar4 = false;
        }
        if (bVar4) {
          show_hint(0x8000000,0x261);
        }
      }
      if (((game_state.tribes[iVar5].shaman)->vehicle == 0) &&
         ((terrain_categories[(&game_state.cells[0].category)[iVar6] & 0xf].kind & 2) == 0)) {
        return 1;
      }
    }
    else if ((terrain_categories[(&game_state.cells[0].category)[iVar6] & 0xf].kind & 2) == 0) {
      iVar8 = 1;
    }
  }
  return iVar8;
}
