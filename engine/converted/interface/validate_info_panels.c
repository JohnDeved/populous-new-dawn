#include "../original.h"

// 00504660
/* Close panels whose object is gone and renew the attacker or guard they show */

void validate_info_panels(void)

{
  byte bVar1;
  sbyte sVar2;
  T_person *ppVar3;
  T_object *poVar4;
  bool bVar5;
  uint uVar6;
  int iVar7;
  T_person *person;
  T_object *poVar8;
  uint uVar9;
  ushort *puVar10;
  T_object *poVar11;
  T_object *poVar12;
  uint local_10;
  T_info_panel *local_c;
  int local_8;

  uVar6 = (uint)info_panel_count;
  local_10 = 0;
  local_8 = 0;
  local_c = info_panels;
  if (uVar6 != 0) {
    puVar10 = &info_panels[0].panel_object;
    do {
      if (local_c->used != 0) {
        poVar11 = (T_object *)0x0;
        local_8 = local_8 + 1;
        bVar5 = false;
        if (((puVar10[1] != 0) && (poVar12 = object_by_id[puVar10[1]], (poVar12->flags2 & 1) == 0))
           && (poVar12->class != 0)) {
          poVar11 = poVar12;
        }
        if (poVar11 == (T_object *)0x0) {
LAB_00504827:
          bVar5 = true;
        }
        else {
          bVar1 = poVar11->class;
          if (bVar1 == 2) {
            poVar12 = (T_object *)0x0;
            if (((*puVar10 != 0) && (poVar4 = object_by_id[*puVar10], (poVar4->flags2 & 1) == 0)) &&
               (poVar4->class != 0)) {
              poVar12 = poVar4;
            }
            if (poVar12 != (T_object *)0x0) {
              if (*(ushort *)&poVar12->field_0x6e == 0) {
                iVar7 = find_building_attacker(poVar11,(int)player_tribe);
                if (iVar7 != 0) {
                  *(undefined2 *)&poVar12->field_0x6e = *(undefined2 *)(iVar7 + 0x24);
                }
              }
              else {
                ppVar3 = (T_person *)object_by_id[*(ushort *)&poVar12->field_0x6e];
                person = (T_person *)0x0;
                if (((ppVar3->flags2 & 1) == 0) && (ppVar3->class != 0)) {
                  person = ppVar3;
                }
                if ((person == (T_person *)0x0) ||
                   (iVar7 = person_attacks_building(person,(int)poVar11), iVar7 == 0)) {
                  *(undefined2 *)&poVar12->field_0x6e = 0;
                  iVar7 = find_building_attacker(poVar11,(int)player_tribe);
                  if (iVar7 != 0) {
                    *(undefined2 *)&poVar12->field_0x6e = *(undefined2 *)(iVar7 + 0x24);
                  }
                }
              }
            }
          }
          else if (bVar1 == 5) {
            if ((poVar11->model == 9) && (poVar11->state == 0xc)) goto LAB_00504827;
          }
          else if (bVar1 == 10) {
            poVar12 = (T_object *)0x0;
            if (((*puVar10 != 0) && (poVar4 = object_by_id[*puVar10], (poVar4->flags2 & 1) == 0)) &&
               (poVar4->class != 0)) {
              poVar12 = poVar4;
            }
            if ((poVar12 != (T_object *)0x0) && (*(ushort *)&poVar12->field_0x6c != 0)) {
              poVar4 = object_by_id[*(ushort *)&poVar12->field_0x6c];
              poVar8 = (T_object *)0x0;
              if (((poVar4->flags2 & 1) == 0) && (poVar4->class != 0)) {
                poVar8 = poVar4;
              }
              if ((poVar8 == (T_object *)0x0) || ((poVar8->field_0x7a & 0x80) == 0)) {
                *(undefined2 *)&poVar12->field_0x6c = 0;
                iVar7 = find_guard_for_cell(poVar11,player_tribe);
                if (iVar7 != 0) {
                  *(undefined2 *)&poVar12->field_0x6c = *(undefined2 *)(iVar7 + 0x24);
                }
              }
            }
          }
        }
        if (bVar5) {
          uVar9 = local_10 & 0xff;
          sVar2 = info_panels[uVar9].phase;
          if ((((-1 < sVar2) && (sVar2 < 3)) &&
              (*(char *)(uVar9 * 0x9e + 0x895fcf + sVar2 * 4) == '\x01')) &&
             (*(short *)&info_panels[uVar9].field_0x22 != 0)) {
            free_panel_effect(CONCAT22(sVar2 >> 7,*(short *)&info_panels[uVar9].field_0x22));
            *(undefined2 *)&info_panels[uVar9].field_0x22 = 0;
          }
          poVar11 = (T_object *)0x0;
          if (((info_panels[uVar9].object != 0) &&
              (poVar12 = object_by_id[info_panels[uVar9].object], (poVar12->flags2 & 1) == 0)) &&
             (poVar12->class != 0)) {
            poVar11 = poVar12;
          }
          if (poVar11 != (T_object *)0x0) {
            poVar11->flags3 = poVar11->flags3 & 0xff7fffff;
          }
          poVar11 = (T_object *)0x0;
          info_panels[uVar9].used = 0;
          info_panels[uVar9].frames_left = 0;
          info_panels[uVar9].object = 0;
          info_panel_count = info_panel_count - 1;
          if (((info_panels[uVar9].panel_object != 0) &&
              (poVar12 = object_by_id[info_panels[uVar9].panel_object], (poVar12->flags2 & 1) == 0))
             && (poVar12->class != 0)) {
            poVar11 = poVar12;
          }
          if (poVar11 != (T_object *)0x0) {
            delete_object(poVar11);
          }
        }
      }
      puVar10 = puVar10 + 0x4f;
      local_c = local_c + 1;
      local_10 = local_10 + 1;
    } while (local_8 < (int)uVar6);
  }
  return;
}
