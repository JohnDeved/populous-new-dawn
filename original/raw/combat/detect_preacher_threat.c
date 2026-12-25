#include "../original.h"

// 0051f030
/* Look for enemy Preachers and Shamans (and own people who listen to a sermon), or for enemies who
   could attack this Preacher */

undefined4
detect_preacher_threat
          (T_person *param_1,undefined2 param_2,int param_3,int param_4,undefined4 param_5,
          char param_6,undefined4 *param_7,char param_8,undefined4 *param_9)

{
  char cVar1;
  byte bVar2;
  T_person *ppVar3;
  uint uVar4;
  bool bVar5;
  byte bVar6;
  uint uVar7;
  undefined2 uVar11;
  uint uVar8;
  int iVar9;
  undefined4 uVar10;
  char local_11;
  undefined2 local_10;
  undefined2 local_e;

  PART(local_10,0,1) = (char)param_2;
  cVar1 = (char)local_10 - (char)param_3;
  PART(local_10,1,1) = (char)((ushort)param_2 >> 8);
  uVar7 = param_3 + 1;
  local_10 = CONCAT11(PART(local_10,1,1) - (char)param_4,cVar1);
  param_4 = param_4 + 1;
  local_11 = '\0';
  uVar11 = (undefined2)(uVar7 >> 0x10);
  if (param_8 == '\0') {
    if (param_7 != (undefined4 *)0x0) {
      *param_7 = 0;
    }
    uVar10 = CONCAT22(uVar11,local_10);
    while ((param_4 != 0 && (uVar4 = uVar7, uVar8 = uVar7, local_11 == '\0'))) {
      while ((PART(local_e,1,1) = (char)(local_10 >> 8), uVar4 != 0 && (local_11 == '\0'))) {
        uVar8 = (local_10 & 0xfe) * 2 | local_10 & 0xfe00;
        ppVar3 = (T_person *)object_by_id[(short)(&game_state.cells[0].first_object)[uVar8 * 2]];
        while ((ppVar3 != (T_person *)0x0 && (local_11 == '\0'))) {
          if (ppVar3->class == 1) {
            if ((ppVar3->model == 4) || (ppVar3->model == 7)) {
              if ((ppVar3->fight == 0) &&
                 (((ppVar3->flags2 & 0x800000) == 0 &&
                  ((person_state_types[ppVar3->state].flags & 0x400) == 0)))) {
                bVar5 = true;
                if ((ppVar3->life < 1) || ((ppVar3->flags2 & 0x10000) != 0)) {
LAB_0051f22a:
                  bVar5 = false;
                }
                else {
                  bVar2 = param_1->tribe;
                  if (((bVar2 == 0xff) || (bVar6 = ppVar3->tribe, bVar6 == 0xff)) ||
                     (bVar2 == bVar6)) {
                    bVar6 = 1;
                  }
                  else {
                    bVar6 = game_state.alliances[(char)bVar2] & '\x01' << (bVar6 & 0x1f);
                  }
                  if ((((bVar6 != 0) || (bVar2 == ppVar3->tribe)) ||
                      ((ppVar3->tribe == 0xff ||
                       ((iVar9 = spy_shows_tribe(ppVar3,(int)(char)bVar2), iVar9 != 0 ||
                        (iVar9 = spy_shows_tribe(param_1,(int)ppVar3->tribe), iVar9 != 0)))))) ||
                     ((ppVar3->flags4 & 0x1000) != 0)) goto LAB_0051f22a;
                  bVar2 = param_1->model;
                  if (bVar2 == 4) {
                    if (((((byte)game_state.game_flags & 2) != 0) || (ppVar3->model == 4)) ||
                       (ppVar3->model == 7)) goto LAB_0051f22f;
                    goto LAB_0051f22a;
                  }
                  if (bVar2 == 6) {
                    if ((((byte)game_state.game_flags & 2) != 0) && (ppVar3->model == 7))
                    goto LAB_0051f22a;
                  }
                  else if ((bVar2 != 8) && (ppVar3->model == 8)) goto LAB_0051f22a;
                }
LAB_0051f22f:
                if ((bVar5) && (ppVar3->vehicle == 0)) {
                  local_11 = '\x02';
                }
              }
            }
            else if ((((param_6 != '\0') && (param_7 != (undefined4 *)0x0)) &&
                     (param_1->tribe == ppVar3->tribe)) && (ppVar3->state == 0x17)) {
              *param_7 = ppVar3;
            }
          }
          uVar8 = (uint)ppVar3->cell_next;
          ppVar3 = (T_person *)object_by_id[uVar8];
        }
        PART(local_e,0,1) = (char)local_10;
        local_e = CONCAT11(PART(local_e,1,1),(char)local_e + '\x02');
        uVar4 = uVar4 - 1;
        local_10 = local_e;
      }
      uVar10 = CONCAT31((int3)(uVar8 >> 8),cVar1);
      param_4 = param_4 + -1;
      local_e = CONCAT11(PART(local_e,1,1) + '\x02',cVar1);
      local_10 = local_e;
    }
  }
  else {
    uVar10 = CONCAT22(uVar11,local_10);
    *param_9 = 0;
    while ((param_4 != 0 && (uVar4 = uVar7, uVar8 = uVar7, local_11 == '\0'))) {
      while ((PART(local_e,1,1) = (char)(local_10 >> 8), uVar4 != 0 && (local_11 == '\0'))) {
        uVar8 = (local_10 & 0xfe) * 2 | local_10 & 0xfe00;
        ppVar3 = (T_person *)object_by_id[(short)(&game_state.cells[0].first_object)[uVar8 * 2]];
        while ((ppVar3 != (T_person *)0x0 && (local_11 == '\0'))) {
          if ((ppVar3->class == 1) && ((ppVar3->model != 4 && (ppVar3->model != 7)))) {
            bVar5 = true;
            if ((param_1->life < 1) || ((param_1->flags2 & 0x10000) != 0)) {
LAB_0051f3eb:
              bVar5 = false;
            }
            else {
              bVar2 = ppVar3->tribe;
              if (((bVar2 == 0xff) || (bVar6 = param_1->tribe, bVar6 == 0xff)) || (bVar6 == bVar2))
              {
                bVar6 = 1;
              }
              else {
                bVar6 = game_state.alliances[(char)bVar2] & '\x01' << (bVar6 & 0x1f);
              }
              if ((((bVar6 != 0) || (param_1->tribe == bVar2)) ||
                  ((param_1->tribe == 0xff ||
                   ((iVar9 = spy_shows_tribe(param_1,(int)(char)bVar2), iVar9 != 0 ||
                    (iVar9 = spy_shows_tribe(ppVar3,(int)param_1->tribe), iVar9 != 0)))))) ||
                 ((param_1->flags4 & 0x1000) != 0)) goto LAB_0051f3eb;
              bVar2 = ppVar3->model;
              if (bVar2 == 4) {
                if (((((byte)game_state.game_flags & 2) != 0) || (param_1->model == 4)) ||
                   (param_1->model == 7)) goto LAB_0051f3f0;
                goto LAB_0051f3eb;
              }
              if (bVar2 == 6) {
                if ((((byte)game_state.game_flags & 2) != 0) && (param_1->model == 7))
                goto LAB_0051f3eb;
              }
              else if ((bVar2 != 8) && (param_1->model == 8)) goto LAB_0051f3eb;
            }
LAB_0051f3f0:
            if (((bVar5) && (ppVar3->tribe != -1)) &&
               ((ppVar3->fight == 0 && (ppVar3->state != 0x17)))) {
              local_11 = '\x02';
              *param_9 = ppVar3;
            }
          }
          uVar8 = (uint)ppVar3->cell_next;
          ppVar3 = (T_person *)object_by_id[uVar8];
        }
        PART(local_e,0,1) = (char)local_10;
        local_e = CONCAT11(PART(local_e,1,1),(char)local_e + '\x02');
        uVar4 = uVar4 - 1;
        local_10 = local_e;
      }
      uVar10 = CONCAT31((int3)(uVar8 >> 8),cVar1);
      param_4 = param_4 + -1;
      local_e = CONCAT11(PART(local_e,1,1) + '\x02',cVar1);
      local_10 = local_e;
    }
  }
  return CONCAT31((int3)((uint)uVar10 >> 8),local_11);
}
