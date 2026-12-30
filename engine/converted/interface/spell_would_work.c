#include "../original.h"

// 00499ac0
/* Warn or refuse when a group spell would affect nobody */

bool spell_would_work(char param_1,uint *param_2)

{
  T_person *ppVar1;
  T_object *poVar2;
  bool bVar3;
  bool bVar4;
  char cVar5;
  ushort uVar6;
  int iVar7;
  code *pcVar8;
  int iVar9;
  uint uVar10;
  uint uVar11;
  bool local_9;
  undefined2 local_8;
  undefined2 local_6;
  undefined4 local_4;

  pcVar8 = (code *)0x0;
  bVar4 = false;
  local_9 = true;
  ppVar1 = game_state.tribes[player_tribe].shaman;
  if (ppVar1 != (T_person *)0x0) {
    uVar11 = *param_2;
    local_4 = uVar11;
    switch(param_1) {
    case '\x06':
    case '\x13':
    case '\x14':
      if (param_1 == '\x06') {
        pcVar8 = invisibility_applies;
        uVar11 = 600;
        uVar10 = 0x40000;
      }
      else if (param_1 == '\x13') {
        pcVar8 = shield_applies;
        uVar11 = 600;
        uVar10 = 0x20000;
      }
      else {
        uVar10 = uVar11;
        if (param_1 == '\x14') {
          pcVar8 = bloodlust_applies;
          uVar11 = 600;
          uVar10 = 0x100000;
        }
      }
      cVar5 = affect_nearest_targets(player_tribe,&local_4,999,3,pcVar8,0);
      if (((cVar5 != '\0') || (uVar6 = ppVar1->x ^ (ushort)local_4, (uVar6 & 0xfe00) != 0)) ||
         (uVar6 = ppVar1->y ^ PART(local_4,2,2), (uVar6 & 0xfe00) != 0)) goto sw_00499b1a_caseD_8;
      local_9 = (PART(campaign_record,5008,4) & uVar10) != 0;
      break;
    case '\a':
      cVar5 = affect_nearest_targets(player_tribe,&local_4,999,3,hypnotise_applies,0);
      if (cVar5 != '\0') goto sw_00499b1a_caseD_8;
      bVar3 = false;
      iVar7 = 3;
      cVar5 = ((byte)(local_4 >> 8) & 0xfe) - 2;
      local_8 = CONCAT11(((byte)(local_4 >> 0x18) & 0xfe) - 2,cVar5);
      local_6 = local_8;
      do {
        if (bVar3) goto LAB_00499cd1;
        iVar9 = 3;
        do {
          if (bVar3) break;
          for (poVar2 = object_by_id
                        [(short)(&game_state.cells[0].first_object)
                                [((local_6 & 0xfe) * 2 | local_6 & 0xfe00) * 2]];
              poVar2 != (T_object *)0x0; poVar2 = object_by_id[poVar2->cell_next]) {
            if ((poVar2->class == 1) && (poVar2->model == 1)) {
              bVar3 = true;
            }
          }
          iVar9 = iVar9 + -1;
          local_6 = CONCAT11(PART(local_6,1,1),(char)local_6 + '\x02');
        } while (iVar9 != 0);
        iVar7 = iVar7 + -1;
        local_6 = CONCAT11(PART(local_6,1,1) + '\x02',cVar5);
      } while (iVar7 != 0);
      if (!bVar3) goto sw_00499b1a_caseD_8;
LAB_00499cd1:
      local_9 = (PART(campaign_record,5008,4) & 0x80000) != 0;
      uVar11 = 0x259;
      uVar10 = 0x80000;
      break;
    default:
      goto sw_00499b1a_caseD_8;
    case '\f':
      PART(local_4,0,2) = (ushort)uVar11;
      uVar6 = ppVar1->x ^ (ushort)local_4;
      if (((uVar6 & 0xfe00) != 0) ||
         (PART(local_4,2,2) = (ushort)(uVar11 >> 0x10), uVar6 = ppVar1->y ^ PART(local_4,2,2),
         (uVar6 & 0xfe00) != 0)) goto sw_00499b1a_caseD_8;
      local_9 = (PART(campaign_record,5008,4) & 0x10000) != 0;
      uVar11 = 0x256;
      uVar10 = 0x10000;
    }
    bVar4 = true;
    show_hint(uVar10,uVar11);
  }
sw_00499b1a_caseD_8:
  if (((byte)session_flags & 8) == 0) {
    if ((!bVar4) && (local_9 != false)) {
      reset_tooltip();
    }
  }
  else {
    local_9 = true;
  }
  return local_9;
}
