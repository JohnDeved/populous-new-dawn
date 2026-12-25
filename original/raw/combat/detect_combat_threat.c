#include "../original.h"

// 0051eab0
/* Search a rectangle of cells for a fight, person or building that may be attacked */

undefined4
detect_combat_threat
          (T_person *param_1,undefined2 param_2,int param_3,int param_4,char param_5,char param_6)

{
  byte bVar1;
  T_person *person;
  bool bVar2;
  ushort uVar3;
  T_object *poVar4;
  char cVar5;
  T_object *poVar6;
  uint uVar7;
  int iVar8;
  T_object *poVar9;
  T_object *poVar10;
  byte bVar11;
  uint uVar12;
  byte bVar13;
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
  poVar6 = (T_object *)(param_3 + 1);
  param_4 = param_4 + 1;
  poVar10 = poVar6;
  do {
    uVar3 = CONCAT11(cStack_f,local_10);
    if ((param_4 == 0) || (poVar4 = poVar6, poVar9 = poVar6, local_11 != '\0')) {
      return CONCAT31((int3)((uint)poVar10 >> 8),local_11);
    }
    while ((PART(local_e,1,1) = (char)(uVar3 >> 8), poVar4 != (T_object *)0x0 && (local_11 == '\0'))) {
      uVar7 = (uVar3 & 0xfe) * 2 | uVar3 & 0xfe00;
      poVar9 = (T_object *)
               (terrain_categories[(&game_state.cells[0].category)[uVar7 * 4] & 0xf].kind &
               0xffffff02);
      cVar5 = (char)poVar9;
      person = (T_person *)object_by_id[(short)(&game_state.cells[0].first_object)[uVar7 * 2]];
      while (person != (T_person *)0x0) {
        if (local_11 != '\0') goto LAB_0051edcd;
        if (person->class == 1) {
          if ((cVar5 == '\0') && ((person->flags2 & 0x800000) == 0)) {
            bVar2 = false;
            if ((person->fight != 0) && (object_by_id[(short)person->fight]->model != 9)) {
              bVar2 = true;
            }
            if ((((!bVar2) && (person->vehicle == 0)) && (person->state != 0x17)) &&
               ((person_state_types[person->state].flags & 0x400) == 0)) {
              bVar2 = true;
              if ((person->life < 1) || ((person->flags2 & 0x10000) != 0)) {
LAB_0051ecbc:
                bVar2 = false;
              }
              else {
                bVar11 = param_1->tribe;
                if ((bVar11 == 0xff) ||
                   ((bVar13 = person->tribe, bVar13 == 0xff || (bVar13 == bVar11)))) {
                  bVar13 = 1;
                }
                else {
                  bVar13 = game_state.alliances[(char)bVar11] & '\x01' << (bVar13 & 0x1f);
                }
                if ((((bVar13 != 0) || (person->tribe == bVar11)) || (person->tribe == 0xff)) ||
                   (((iVar8 = spy_shows_tribe(person,(int)(char)bVar11), iVar8 != 0 ||
                     (iVar8 = spy_shows_tribe(param_1,(int)person->tribe), iVar8 != 0)) ||
                    ((person->flags4 & 0x1000) != 0)))) goto LAB_0051ecbc;
                bVar11 = param_1->model;
                if (bVar11 == 4) {
                  if (((((byte)game_state.game_flags & 2) != 0) || (person->model == 4)) ||
                     (person->model == 7)) goto LAB_0051ecc1;
                  goto LAB_0051ecbc;
                }
                if (bVar11 == 6) {
                  if ((((byte)game_state.game_flags & 2) != 0) && (person->model == 7))
                  goto LAB_0051ecbc;
                }
                else if ((bVar11 != 8) && (person->model == 8)) goto LAB_0051ecbc;
              }
LAB_0051ecc1:
              if (bVar2) {
                local_11 = '\x02';
              }
            }
          }
        }
        else if ((person->class == 10) && (person->model == 8)) {
          if (param_6 == '\0') {
            if ((person_types[param_1->model].flags & 0x40) == 0) {
              uVar12 = person->flags4 & 0x100000;
            }
            else {
              uVar12 = person->flags4 & 0x200000;
            }
            if (uVar12 != 0) goto LAB_0051ed14;
          }
          local_11 = '\x01';
        }
LAB_0051ed14:
        poVar9 = (T_object *)(uint)person->cell_next;
        person = (T_person *)object_by_id[(int)poVar9];
      }
      if ((local_11 == '\0') && (param_5 != '\0')) {
        if ((bVar1 == 0xff) ||
           ((bVar11 = ((&game_state.cells[0].site_and_towers)[uVar7 * 4] & 0xf) - 1, bVar11 == 0xff
            || (bVar11 == bVar1)))) {
          poVar9 = (T_object *)CONCAT31((int3)((uint)poVar9 >> 8),1);
        }
        else {
          poVar9 = (T_object *)
                   CONCAT31((char)bVar1 >> 7,
                            game_state.alliances[(char)bVar1] & '\x01' << (bVar11 & 0x1f));
        }
        if ((char)poVar9 == '\0') {
          poVar9 = (T_object *)(&game_state.cells[0].flags)[uVar7];
          uVar12 = (uint)poVar9 & 0x200;
          if ((uVar12 != 0) || (((uint)poVar9 & 0x400) != 0)) {
            poVar9 = object_by_id[(&game_state.cells[0].building)[uVar7 * 2] & 0x3ff];
            if (uVar12 == 0) {
              poVar9 = (T_object *)may_attack_plan(poVar9,param_1);
              bVar11 = (byte)poVar9;
              goto joined_r0x0051edc6;
            }
LAB_0051edc8:
            local_11 = '\x03';
          }
        }
        else if ((*(byte *)((int)&game_state.cells[0].flags + uVar7 * 4 + 1) & 2) != 0) {
          poVar9 = (T_object *)((&game_state.cells[0].building)[uVar7 * 2] & 0x3ff);
          bVar11 = object_by_id[(int)poVar9]->field_0x9c & 0x10;
joined_r0x0051edc6:
          if (bVar11 != 0) goto LAB_0051edc8;
        }
      }
LAB_0051edcd:
      PART(local_e,0,1) = (char)uVar3;
      local_e = CONCAT11(PART(local_e,1,1),(char)local_e + '\x02');
      poVar4 = (T_object *)&poVar4[-1].field_0xb2;
      uVar3 = local_e;
    }
    poVar10 = (T_object *)CONCAT31((int3)((uint)poVar9 >> 8),local_10);
    param_4 = param_4 + -1;
    cStack_f = PART(local_e,1,1) + '\x02';
  } while( true );
}
