#include "../original.h"

// 004b8bb0
/* Give work at a site under construction and finish it */

void step_construction_crew(T_person *param_1)

{
  uint *puVar1;
  ushort uVar2;
  ushort uVar3;
  T_object *poVar4;
  int iVar5;
  bool bVar6;
  short sVar7;
  uint uVar8;
  int *piVar9;
  int *piVar10;
  int iVar11;
  uint uVar12;
  ushort *puVar13;
  byte bVar14;
  int iVar15;
  undefined2 local_ea;
  uint local_e8;
  T_object *local_e0;
  int *local_d8;
  uint local_d4;
  struct __attribute__((packed)) { int local_c8[7]; int local_ac; char tail[8]; } frame_c8;
  struct __attribute__((packed)) { int local_a0[20]; int local_50[20]; } frame_a0;

  bVar6 = false;
  local_e0 = (T_object *)0x0;
  uVar2 = *(ushort *)((int)param_1->orders + 7);
  if (((uVar2 != 0) && (poVar4 = object_by_id[uVar2], (poVar4->flags2 & 1) == 0)) &&
     (poVar4->class != 0)) {
    local_e0 = poVar4;
  }
  if ((param_1->flags2 & 4) != 0) {
    param_1->flags2 = param_1->flags2 & 0xfffffffb;
  }
  prune_builders((T_building_plan *)param_1);
  local_d4 = (uint)*(byte *)((int)param_1->orders + 0xf);
  bVar14 = *(byte *)((int)&param_1->fight + 1);
  uVar2 = unit_type_array_building[bVar14].builders_minimum;
  iVar11 = (uint)unit_type_array_building[bVar14].wood_cost -
           (int)*(short *)((int)param_1->orders + 0xb);
  uVar3 = *(ushort *)((int)param_1->orders + 9);
  if (1 < uVar3) {
    *(ushort *)((int)param_1->orders + 9) = uVar3 - 1;
  }
  local_e8 = local_d4;
  if (local_d4 != 0) {
    uVar8 = local_d4 / 2;
    if (uVar8 == 0) {
      uVar8 = 1;
    }
    iVar15 = 0;
    uVar12 = (uint)*(byte *)((int)param_1->orders + 0xf);
    if (uVar12 != 0) {
      puVar13 = &param_1->anchor_y;
      piVar9 = frame_a0.local_a0;
      do {
        piVar10 = piVar9;
        if (*puVar13 != 0) {
          piVar10 = piVar9 + 1;
          iVar15 = iVar15 + 1;
          *piVar9 = (int)object_by_id[*puVar13];
        }
        puVar13 = puVar13 + 1;
        piVar9 = piVar10;
      } while (iVar15 < (int)uVar12);
    }
    piVar9 = frame_c8.local_c8;
    for (iVar15 = 10; iVar15 != 0; iVar15 = iVar15 + -1) {
      *piVar9 = 0;
      piVar9 = piVar9 + 1;
    }
    count_builder_tasks(param_1,frame_a0.local_a0,frame_c8.local_c8,frame_a0.local_50);
    if ((((param_1->counter & 0xf) == 0) && (local_e0 != (T_object *)0x0)) &&
       ((local_e0->state == 4 && (local_e8 = 0, local_d4 != 0)))) {
      local_d8 = frame_a0.local_a0;
      do {
        poVar4 = (T_object *)*local_d8;
        local_ea = CONCAT11((char)(poVar4->y >> 8),(char)(poVar4->x >> 8));
        if (((&game_state.cells[0].building)[((local_ea & 0xfe) * 2 | local_ea & 0xfe00) * 2] &
            0x3ff) == 0) {
          cancel_obstacle_steering(poVar4);
          if ((poVar4->flags2 & 0x100000) != 0) goto LAB_004b8dee;
          poVar4->field_0x7d = poVar4->state;
          if (((byte)game_state.game_flags & 2) == 0) {
            bVar14 = poVar4->model;
LAB_004b8dcf:
            bVar14 = person_types[bVar14].default_state;
          }
          else {
            bVar14 = poVar4->model;
            if (bVar14 != 7) goto LAB_004b8dcf;
            bVar14 = 0x27;
          }
          empty_unit_function(poVar4);
          poVar4->state = bVar14;
LAB_004b8de5:
          init_object_state(poVar4);
        }
        else if ((poVar4->flags2 & 0x100000) == 0) {
          poVar4->field_0x7d = poVar4->state;
          empty_unit_function(poVar4);
          poVar4->state = 0x1a;
          goto LAB_004b8de5;
        }
LAB_004b8dee:
        local_d8 = local_d8 + 1;
        local_d4 = local_d4 - 1;
      } while (local_d4 != 0);
    }
    if (local_e8 < uVar2) {
      bVar6 = true;
      if (((iVar11 != 0) && (frame_c8.local_c8[2] < (int)local_e8)) && (local_e8 != 0)) {
        piVar9 = frame_a0.local_a0;
        uVar8 = local_e8;
        do {
          iVar15 = *piVar9;
          piVar9 = piVar9 + 1;
          *(undefined1 *)(iVar15 + 0x2d) = 2;
          puVar1 = (uint *)(iVar15 + 0xc);
          *puVar1 = *puVar1 | 0x40000000;
          uVar8 = uVar8 - 1;
        } while (uVar8 != 0);
      }
      goto LAB_004b8ec2;
    }
    if ((param_1->counter & 0xf) != 0) goto LAB_004b8ec2;
    sVar7 = *(short *)((int)param_1->orders + 9);
    if ((sVar7 != 0) &&
       (sVar7 = sVar7 + -1, *(short *)((int)param_1->orders + 9) = sVar7, sVar7 == 0)) {
      end_site_smoke(param_1);
    }
    if (*(short *)((int)param_1->orders + 9) != 0) goto LAB_004b8ec2;
    if (0 < iVar11) {
      iVar15 = uVar8 - frame_c8.local_ac;
      if (iVar11 < (int)(uVar8 - frame_c8.local_ac)) {
        iVar15 = iVar11;
      }
      if (0 < frame_c8.local_c8[2]) {
        piVar9 = frame_a0.local_50;
        do {
          if (iVar15 < 1) break;
          iVar5 = *piVar9;
          piVar9 = piVar9 + 1;
          frame_c8.local_c8[2] = frame_c8.local_c8[2] + -1;
          iVar15 = iVar15 + -1;
          *(undefined1 *)(iVar5 + 0x2d) = 7;
          puVar1 = (uint *)(iVar5 + 0xc);
          *puVar1 = *puVar1 | 0x40000000;
        } while (0 < frame_c8.local_c8[2]);
      }
      goto LAB_004b8ec2;
    }
  }
  bVar6 = true;
LAB_004b8ec2:
  if ((bVar6) && (iVar11 < 1)) {
    bVar6 = true;
    if ((local_e8 != 0) && (local_e8 != 0)) {
      piVar9 = frame_a0.local_a0;
      do {
        iVar11 = *piVar9;
        if (*(char *)(iVar11 + 0x2d) != '\x01') {
          if (*(char *)(iVar11 + 0x2d) == '\t') {
            if (*(char *)(iVar11 + 0xa8) != '\x06') {
              bVar6 = false;
            }
          }
          else {
            *(undefined1 *)(iVar11 + 0x2d) = 9;
            *(uint *)(iVar11 + 0xc) = *(uint *)(iVar11 + 0xc) | 0x40000000;
            bVar6 = false;
          }
        }
        piVar9 = piVar9 + 1;
        local_e8 = local_e8 - 1;
      } while (local_e8 != 0);
    }
    if (bVar6) {
      if (local_e0 != (T_object *)0x0) {
        *(undefined2 *)&local_e0->field_0x82 = 0;
      }
      delete_object(param_1);
    }
  }
  return;
}
