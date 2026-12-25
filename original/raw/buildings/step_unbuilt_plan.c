#include "../original.h"

// 004b8470
/* Give work at a site that is not ready to build */

void step_unbuilt_plan(T_building_plan *param_3)

{
  ushort uVar1;
  bool bVar2;
  bool bVar3;
  bool bVar4;
  char cVar5;
  byte bVar6;
  int *piVar7;
  int iVar8;
  uint uVar9;
  T_object *poVar10;
  ushort *puVar11;
  undefined4 extraout_EDX;
  undefined4 uVar12;
  undefined4 extraout_EDX_00;
  int *extraout_EDX_01;
  uint uVar13;
  int *piVar14;
  int *extraout_EDX_02;
  int *extraout_EDX_03;
  undefined2 uVar15;
  int iVar16;
  uint uVar17;
  byte *pbVar18;
  uint *puVar19;
  struct __attribute__((packed)) { uint local_724; uint local_720; uint local_71c; uint local_718; T_position local_714; } frame_724;
  uint local_70c;
  struct __attribute__((packed)) { int local_708[9]; uint local_6e4; int local_6e0[20]; int local_690[20]; uint local_640[200]; int local_320; undefined2 local_31c; byte local_31a[794]; } frame_708;

  uVar1 = param_3->id;
  iVar16 = 0;
  bVar4 = false;
  bVar3 = false;
  if ((param_3->flags2 & 4) != 0) {
    param_3->flags2 = param_3->flags2 & 0xfffffffb;
    frame_708.local_640[0] = CONCAT31(((B3 *)((uint8_t *)&(frame_708.local_640[0]) + 1))->v,game_state.tribes[param_3->tribe].player_type == 1);
    footprint_cells(CONCAT22((short)((uint)&frame_724.local_724 >> 0x10),(ushort)param_3->shape),
                    CONCAT22((short)((uint)(param_3->tribe * 0x319) >> 0x10),param_3->cell),
                    &frame_708.local_320,&frame_724.local_724);
    uVar15 = (undefined2)((uint)extraout_EDX >> 0x10);
    if (0 < (int)frame_724.local_724) {
      pbVar18 = frame_708.local_31a;
      uVar12 = extraout_EDX;
      do {
        uVar15 = (undefined2)((uint)uVar12 >> 0x10);
        if (bVar3) goto LAB_004b8b48;
        cVar5 = building_cell_valid(game_state.tribes + param_3->tribe,
                                    CONCAT22((short)(frame_708.local_640[0] >> 0x10),
                                             *(undefined2 *)(pbVar18 + -2)),*pbVar18,
                                    param_3->building_model,(uint)uVar1,(char)frame_708.local_640[0]);
        uVar15 = (undefined2)((uint)extraout_EDX_00 >> 0x10);
        if (cVar5 == '\0') {
          bVar3 = true;
        }
        pbVar18 = pbVar18 + 8;
        iVar16 = iVar16 + 1;
        uVar12 = extraout_EDX_00;
      } while (iVar16 < (int)frame_724.local_724);
    }
  }
  if (!bVar3) {
    prune_builders(param_3);
    bVar6 = param_3->building_model;
    uVar17 = (uint)param_3->worker_count;
    piVar14 = (int *)0x0;
    uVar1 = unit_type_array_building[bVar6].builders_minimum;
    local_70c = (uint)unit_type_array_building[bVar6].builders_wanted;
    if (uVar17 != 0) {
      iVar16 = 0;
      frame_724.local_71c = (uint)unit_type_array_building[bVar6].wood_to_start;
      frame_724.local_718 = (uint)param_3->tribe;
      puVar11 = param_3->builders;
      piVar14 = frame_708.local_6e0;
      do {
        piVar7 = piVar14;
        if (*puVar11 != 0) {
          piVar7 = piVar14 + 1;
          iVar16 = iVar16 + 1;
          *piVar14 = (int)object_by_id[*puVar11];
        }
        puVar11 = puVar11 + 1;
        piVar14 = piVar7;
      } while (iVar16 < (int)uVar17);
      piVar14 = frame_708.local_708;
      for (iVar16 = 10; iVar16 != 0; iVar16 = iVar16 + -1) {
        *piVar14 = 0;
        piVar14 = piVar14 + 1;
      }
      count_builder_tasks(param_3,frame_708.local_6e0,frame_708.local_708,frame_708.local_690);
      piVar14 = extraout_EDX_01;
      if (uVar17 < uVar1) {
        if (frame_708.local_708[2] < (int)uVar17) {
          bVar4 = true;
          frame_708.local_640[0] = 2;
        }
      }
      else if (((param_3->counter & 0xf) == 0) &&
              ((((param_3->plan_flags & 1) != 0 || (0 < frame_708.local_708[2])) ||
               ((int)uVar17 <= (int)(frame_708.local_6e4 + frame_708.local_708[2]))))) {
        param_3->plan_flags = param_3->plan_flags & 0xfe;
        pbVar18 = site_needs;
        do {
          *pbVar18 = 0;
          pbVar18 = pbVar18 + 2;
        } while (pbVar18 < &DAT_005a80ce);
        footprint_cells(CONCAT22((short)((uint)&frame_724.local_724 >> 0x10),(ushort)param_3->shape),
                        param_3->cell,&frame_708.local_320,&frame_724.local_724);
        if (param_3->building_model == 10) {
          site_needs[2] = 0;
        }
        else {
          bVar2 = true;
          iVar16 = 0;
          list_level_corners((ushort)param_3->shape,param_3->cell,(int)frame_708.local_640,(int *)&frame_724.local_720);
          if (0 < (int)frame_724.local_720) {
            puVar19 = frame_708.local_640;
            do {
              iVar8 = plan_corner_height(param_3,puVar19);
              uVar9 = iVar8 - *(short *)(*puVar19 + 4);
              uVar13 = (int)uVar9 >> 0x1f;
              if (1 < (int)((uVar9 ^ uVar13) - uVar13)) {
                bVar2 = false;
                break;
              }
              puVar19 = puVar19 + 2;
              iVar16 = iVar16 + 1;
            } while (iVar16 < (int)frame_724.local_720);
          }
          site_needs[2] = !bVar2;
        }
        frame_724.local_720 = frame_724.local_720 & 0xffffff00;
        site_needs[0] = (int)param_3->timber < (int)frame_724.local_71c;
        if (0 < (int)frame_724.local_724) {
          piVar14 = &frame_708.local_320;
          frame_708.local_640[0] = frame_724.local_724;
          do {
            for (poVar10 = object_by_id[*(short *)(*piVar14 + 6)]; poVar10 != (T_object *)0x0;
                poVar10 = object_by_id[poVar10->cell_next]) {
              bVar6 = poVar10->class;
              if (bVar6 == 1) {
                if ((int)poVar10->tribe == frame_724.local_718) {
                  iVar16 = 0;
                  bVar2 = false;
                  if (uVar17 != 0) {
                    piVar7 = frame_708.local_6e0;
                    do {
                      if ((T_object *)*piVar7 == poVar10) {
                        bVar2 = true;
                        break;
                      }
                      piVar7 = piVar7 + 1;
                      iVar16 = iVar16 + 1;
                    } while (iVar16 < (int)uVar17);
                  }
                  if (bVar2) {
                    site_needs[0xc] = site_needs[0xc] + 1;
                  }
                  else {
                    site_needs[6] = site_needs[6] + 1;
                  }
                }
                else {
                  site_needs[8] = site_needs[8] + 1;
                }
              }
              else if (bVar6 == 3) {
                site_needs[10] = site_needs[10] + 1;
              }
              else if ((bVar6 == 5) &&
                      (site_needs[4] = site_needs[4] + 1,
                      (unit_type_array_scenery[poVar10->model].flags & 0x10) != 0)) {
                uVar9 = frame_724.local_720 >> 8;
                frame_724.local_720 = CONCAT31((int3)uVar9,1);
              }
            }
            piVar14 = piVar14 + 2;
            frame_708.local_640[0] = frame_708.local_640[0] - 1;
          } while (frame_708.local_640[0] != 0);
        }
        frame_708.local_640[0] = CONCAT31(((B3 *)((uint8_t *)&(frame_708.local_640[0]) + 1))->v,1);
        pbVar18 = site_needs;
        do {
          if (*pbVar18 != 0) {
            frame_708.local_640[0] = (uint)((B3 *)((uint8_t *)&(frame_708.local_640[0]) + 1))->v << 8;
            break;
          }
          pbVar18 = pbVar18 + 2;
        } while (pbVar18 < &DAT_005a80ce);
        bVar2 = false;
        if ((char)frame_708.local_640[0] != '\0') {
          iVar16 = 0;
          if (uVar17 != 0) {
            piVar14 = frame_708.local_6e0;
            do {
              if (bVar2) goto LAB_004b8855;
              if ((*(char *)(*piVar14 + 0x2d) == '\t') && (*(char *)(*piVar14 + 0xa8) == '\x06')) {
                bVar2 = true;
              }
              piVar14 = piVar14 + 1;
              iVar16 = iVar16 + 1;
            } while (iVar16 < (int)uVar17);
          }
          if (!bVar2) {
            frame_708.local_640[0] = frame_708.local_640[0] & 0xffffff00;
          }
        }
LAB_004b8855:
        if ((char)frame_708.local_640[0] == '\0') {
          bVar2 = false;
          if ((frame_708.local_6e4 == uVar17) && (site_needs[0xc] == 0)) {
            bVar2 = true;
          }
          piVar14 = (int *)0x0;
          pbVar18 = site_needs + 1;
          frame_708.local_640[0] = 0;
          do {
            if (frame_708.local_708[2] == 0) break;
            if (pbVar18 == site_needs + 3) {
              uVar9 = (uint)unit_type_array_building[param_3->building_model].levelers_maximum;
            }
            else if ((pbVar18 == site_needs + 5) && ((char)frame_724.local_720 != '\0')) {
              uVar9 = (uint)(unit_type_array_building[param_3->building_model].levelers_maximum >> 1
                            );
            }
            else {
              uVar9 = 1;
            }
            frame_724.local_71c = 0;
            if (uVar9 != 0) {
              do {
                if (frame_708.local_708[2] == 0) break;
                uVar13 = frame_724.local_718 >> 8;
                frame_724.local_718 = frame_724.local_718 & 0xffffff00;
                if (((piVar14 != (int *)0x6) && (pbVar18[-1] != 0)) &&
                   (frame_708.local_708[*pbVar18] < (int)uVar9)) {
                  frame_724.local_718 = CONCAT31((int3)uVar13,1);
                }
                if ((char)frame_724.local_718 != '\0') {
                  frame_708.local_708[2] = frame_708.local_708[2] + -1;
                  frame_708.local_708[*pbVar18] = frame_708.local_708[*pbVar18] + 1;
                  uVar13 = frame_708.local_640[0];
                  frame_708.local_640[0] = frame_708.local_640[0] + 1;
                  iVar16 = frame_708.local_690[uVar13];
                  *(byte *)(iVar16 + 0x2d) = *pbVar18;
                  puVar19 = (uint *)(iVar16 + 0xc);
                  *puVar19 = *puVar19 | 0x40000000;
                }
                frame_724.local_71c = frame_724.local_71c + 1;
              } while ((int)frame_724.local_71c < (int)uVar9);
            }
            pbVar18 = pbVar18 + 2;
            piVar14 = (int *)((int)piVar14 + 1);
          } while (pbVar18 < &DAT_005a80cf);
          if (((frame_708.local_6e4 + frame_708.local_708[2] == uVar17) && (site_needs[0xc] != 0)) && (uVar17 != 0)) {
            piVar7 = frame_708.local_6e0;
            uVar9 = uVar17;
            do {
              iVar16 = *piVar7;
              if (*(char *)(iVar16 + 0x2d) != '\t') {
                *(byte *)(iVar16 + 0x2d) = site_needs[0xd];
                *(uint *)(iVar16 + 0xc) = *(uint *)(iVar16 + 0xc) | 0x40000000;
              }
              piVar7 = piVar7 + 1;
              uVar9 = uVar9 - 1;
              piVar14 = (int *)0x0;
            } while (uVar9 != 0);
          }
          if (bVar2) {
            *(undefined1 *)(frame_708.local_6e0[0] + 0x2d) = 2;
            *(uint *)(frame_708.local_6e0[0] + 0xc) = *(uint *)(frame_708.local_6e0[0] + 0xc) | 0x40000000;
          }
        }
        else {
          frame_724.local_714.x = param_3->placed_x;
          frame_724.local_714.y = param_3->placed_y;
          frame_724.local_714.height = 0;
          create_bare_object = 1;
          *(uint *)creation_args_top = (uint)param_3->quarter_turn;
          *(uint *)&creation_args_top->field_0x4 = (uint)param_3->id;
          creation_args_top->unit_ptr = (T_object *)0x1;
          *(undefined4 *)&creation_args_top->field_0xc = 0xffffffff;
          *(undefined4 *)&creation_args_top->field_0x10 = 0;
          creation_args_top = creation_args_top + 1;
          has_creation_args = 1;
          poVar10 = create_object(2,param_3->building_model,param_3->tribe,&frame_724.local_714);
          piVar14 = extraout_EDX_02;
          if (poVar10 != (T_object *)0x0) {
            param_3->building = poVar10->id;
            if ((param_3->flags2 & 0x100000) == 0) {
              empty_unit_function(param_3);
              param_3->state = 2;
              init_object_state((T_object *)param_3);
            }
            if (has_creation_args != 0) {
              poVar10->flags2 = poVar10->flags2 | 0x400;
              has_creation_args = 0;
            }
            init_object_type(poVar10);
            poVar10->height = param_3->height;
            piVar14 = extraout_EDX_03;
          }
          if (uVar17 != 0) {
            piVar7 = frame_708.local_6e0;
            uVar9 = uVar17;
            do {
              piVar14 = (int *)*piVar7;
              piVar7 = piVar7 + 1;
              *(undefined1 *)((int)piVar14 + 0x2d) = 2;
              piVar14[3] = piVar14[3] | 0x40000000;
              *(undefined1 *)(piVar14 + 0x2a) = 0x15;
              *(byte *)((int)piVar14 + 0x76) = *(byte *)((int)piVar14 + 0x76) | 0x10;
              uVar9 = uVar9 - 1;
            } while (uVar9 != 0);
          }
        }
      }
      if ((bVar4) && (uVar17 != 0)) {
        piVar14 = frame_708.local_6e0;
        uVar9 = uVar17;
        do {
          iVar16 = *piVar14;
          if ((*(byte *)(iVar16 + 0x2d) != frame_708.local_640[0]) && (*(byte *)(iVar16 + 0x2d) != 1)) {
            *(char *)(iVar16 + 0x2d) = (char)frame_708.local_640[0];
            *(uint *)(iVar16 + 0xc) = *(uint *)(iVar16 + 0xc) | 0x40000000;
          }
          piVar14 = piVar14 + 1;
          uVar9 = uVar9 - 1;
        } while (uVar9 != 0);
      }
    }
    uVar15 = (undefined2)((uint)piVar14 >> 0x10);
    if (((((int)uVar17 < (int)local_70c) && ((param_3->counter & 0x7f) == 0)) && (uVar17 == 0)) &&
       (bVar6 = param_3->idle_checks + 1, param_3->idle_checks = bVar6, 0x32 < bVar6)) {
      bVar3 = true;
    }
LAB_004b8b48:
    if (!bVar3) {
      return;
    }
  }
  footprint_cells(CONCAT22((short)((uint)&frame_724.local_724 >> 0x10),(ushort)param_3->shape),
                  CONCAT22(uVar15,param_3->cell),&frame_708.local_320,&frame_724.local_724);
  frame_708.local_640[0] = CONCAT22(PART(frame_708.local_640[0],2,2),frame_708.local_31c);
  apply_plan_to_ground(frame_708.local_640[0],0,0,param_3->tribe,3);
  return;
}
