#include "../original.h"

// 0051f470
/* Look for something a Firewarrior can shoot in an area; also used by guard posts */

undefined4
detect_firewarrior_target
          (T_person *param_1,undefined2 param_2,int param_3,int param_4,char param_5,char param_6)

{
  byte bVar1;
  T_person *person;
  T_object *poVar2;
  ushort uVar3;
  uint uVar4;
  bool bVar5;
  byte bVar6;
  uint uVar7;
  uint uVar8;
  int iVar9;
  uint uVar10;
  byte bVar11;
  char local_11;
  char local_10;
  char cStack_f;
  undefined2 local_e;

  local_11 = '\0';
  cStack_f = (char)((ushort)param_2 >> 8);
  cStack_f = cStack_f - (char)param_4;
  local_10 = (char)param_2;
  bVar1 = param_1->tribe;
  local_10 = local_10 - (char)param_3;
  uVar7 = param_3 + 1;
  param_4 = param_4 + 1;
  uVar8 = uVar7;
  do {
    uVar3 = CONCAT11(cStack_f,local_10);
    if ((param_4 == 0) || (uVar4 = uVar7, uVar10 = uVar7, local_11 != '\0')) {
      return CONCAT31((int3)(uVar8 >> 8),local_11);
    }
    while ((PART(local_e,1,1) = (char)(uVar3 >> 8), uVar4 != 0 && (local_11 == '\0'))) {
      uVar8 = (uVar3 & 0xfe) * 2 | uVar3 & 0xfe00;
      person = (T_person *)object_by_id[(short)(&game_state.cells[0].first_object)[uVar8 * 2]];
      uVar10 = uVar8;
      while (person != (T_person *)0x0) {
        if ((person->class == 1) && ((person->flags2 & 0x800000) == 0)) {
          bVar5 = true;
          if ((person->life < 1) || ((person->flags2 & 0x10000) != 0)) {
LAB_0051f5ea:
            bVar5 = false;
          }
          else {
            bVar11 = param_1->tribe;
            if (((bVar11 == 0xff) || (bVar6 = person->tribe, bVar6 == 0xff)) || (bVar6 == bVar11)) {
              bVar6 = 1;
            }
            else {
              bVar6 = game_state.alliances[(char)bVar11] & '\x01' << (bVar6 & 0x1f);
            }
            if ((((bVar6 != 0) || (person->tribe == bVar11)) ||
                ((person->tribe == 0xff ||
                 ((iVar9 = spy_shows_tribe(person,(int)(char)bVar11), iVar9 != 0 ||
                  (iVar9 = spy_shows_tribe(param_1,(int)person->tribe), iVar9 != 0)))))) ||
               ((person->flags4 & 0x1000) != 0)) goto LAB_0051f5ea;
            bVar11 = param_1->model;
            if (bVar11 == 4) {
              if (((((byte)game_state.game_flags & 2) != 0) || (person->model == 4)) ||
                 (person->model == 7)) goto LAB_0051f5ef;
              goto LAB_0051f5ea;
            }
            if (bVar11 == 6) {
              if ((((byte)game_state.game_flags & 2) != 0) && (person->model == 7))
              goto LAB_0051f5ea;
            }
            else if ((bVar11 != 8) && (person->model == 8)) goto LAB_0051f5ea;
          }
LAB_0051f5ef:
          if (((bVar5) && (uVar10 = firewarrior_can_shoot(param_1,person,0), (char)uVar10 != '\0'))
             && ((person->state != 0x17 &&
                 ((param_6 == '\0' ||
                  (uVar10 = (uint)person->model, (person_types[uVar10].flags & 0x1000) != 0)))))) {
            local_11 = '\x02';
            break;
          }
        }
        uVar10 = (uint)person->cell_next;
        person = (T_person *)object_by_id[uVar10];
      }
      if ((local_11 == '\0') && (param_5 != '\0')) {
        if ((bVar1 == 0xff) ||
           ((bVar11 = ((&game_state.cells[0].site_and_towers)[uVar8 * 4] & 0xf) - 1, bVar11 == 0xff
            || (bVar11 == bVar1)))) {
          uVar10 = CONCAT31((int3)(uVar10 >> 8),1);
        }
        else {
          uVar10 = CONCAT31((char)bVar1 >> 7,
                            game_state.alliances[(char)bVar1] & '\x01' << (bVar11 & 0x1f));
        }
        if ((char)uVar10 == '\0') {
          uVar10 = (&game_state.cells[0].flags)[uVar8];
          if ((((uVar10 & 0x200) != 0) || ((uVar10 & 0x400) != 0)) &&
             ((poVar2 = object_by_id[(&game_state.cells[0].building)[uVar8 * 2] & 0x3ff],
              (uVar10 & 0x200) != 0 ||
              (uVar10 = may_attack_plan(poVar2,param_1), (char)uVar10 != '\0')))) {
            uVar10 = firewarrior_can_shoot(param_1,poVar2,0);
            bVar11 = (byte)uVar10;
joined_r0x0051f701:
            if (bVar11 != 0) {
              local_11 = '\x03';
            }
          }
        }
        else if ((*(byte *)((int)&game_state.cells[0].flags + uVar8 * 4 + 1) & 2) != 0) {
          poVar2 = object_by_id[(&game_state.cells[0].building)[uVar8 * 2] & 0x3ff];
          uVar10 = firewarrior_can_shoot(param_1,poVar2,0);
          if ((char)uVar10 != '\0') {
            bVar11 = poVar2->field_0x9c & 0x10;
            goto joined_r0x0051f701;
          }
        }
      }
      PART(local_e,0,1) = (char)uVar3;
      local_e = CONCAT11(PART(local_e,1,1),(char)local_e + '\x02');
      uVar4 = uVar4 - 1;
      uVar3 = local_e;
    }
    uVar8 = CONCAT31((int3)(uVar10 >> 8),local_10);
    param_4 = param_4 + -1;
    cStack_f = PART(local_e,1,1) + '\x02';
  } while( true );
}
