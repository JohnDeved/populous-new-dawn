#include "../original.h"

// 00478ee0
/* Raise the stored island from -1100 by 4 per turn and create its objects */

byte step_rising_island(T_object *object)

{
  int iVar1;
  byte bVar2;
  T_building_plan *pbVar3;
  bool bVar4;
  bool bVar5;
  bool bVar6;
  bool bVar7;
  bool bVar8;
  char cVar9;
  char cVar10;
  char cVar11;
  ushort uVar12;
  T_object *poVar13;
  uint uVar14;
  int iVar15;
  short sVar16;
  T_building_plan *plan;
  T_building *building;
  int iVar17;
  byte *pbVar18;
  undefined4 local_1c;
  char local_16;
  char cStack_15;
  undefined1 uStack_14;
  undefined1 uStack_13;
  undefined2 uStack_12;
  int local_10;
  struct __attribute__((packed)) { T_position local_c; char gap_4[2]; int local_4; } frame_c;

  bVar4 = false;
  bVar5 = false;
  bVar6 = false;
  bVar8 = false;
  bVar7 = false;
  local_1c = CONCAT31(((B3 *)((uint8_t *)&(local_1c) + 1))->v,(char)(object->x >> 8)) & 0xfffffffe;
  local_1c = CONCAT22(PART(local_1c,2,2),CONCAT11((char)(object->y >> 8),(undefined1)local_1c)) &
             0xfffffeff;
  PART(frame_c.local_c.x,0,1) = (char)local_1c;
  PART(frame_c.local_c.x,1,1) = (byte)(local_1c >> 8);
  cVar9 = (char)frame_c.local_c.x + -0x18;
  cStack_15 = PART(frame_c.local_c.x,1,1) - 0x18;
  switch(object->substate) {
  case 0:
    bVar8 = true;
    bVar5 = true;
    bVar6 = true;
    if ((object->flags4 & 0x10) == 0) {
      play_sound(object,0xaf,2);
    }
    remove_object_from_cell(object);
    object->field_0x72 = object->tribe;
    *(undefined2 *)&object->field_0x6c = 0;
    object->support_height = -0x44c;
    if (object->tribe == -1) {
      object->field_0x72 = 0;
    }
    iVar17 = 0x19;
    do {
      iVar15 = 1;
      do {
        if ((*(char *)(iVar17 + 0x96a4bf + iVar15) != '\0') &&
           (iVar1 = iVar17 + iVar15, *(char *)(iVar17 + 0x96a4bf + iVar15) != -1)) {
          if (game_state.saved_messages[0x1e][iVar1 + 0x16] == 0) {
            game_state.saved_messages[0x1e][iVar1 + 0x16] = 0xff;
          }
          if (game_state.saved_messages[0x1e][iVar1 + 0x17] == 0) {
            game_state.saved_messages[0x1e][iVar1 + 0x17] = 0xff;
          }
          if (game_state.saved_messages[0x1f][iVar1] == 0) {
            game_state.saved_messages[0x1f][iVar1] = 0xff;
          }
          if (game_state.saved_messages[0x1f][iVar1 + 0x17] == 0) {
            game_state.saved_messages[0x1f][iVar1 + 0x17] = 0xff;
          }
          if (game_state.island_heights[iVar1 + 1] == 0) {
            game_state.island_heights[iVar1 + 1] = 0xff;
          }
          if (game_state.island_heights[iVar1 + 0x18] == 0) {
            game_state.island_heights[iVar1 + 0x18] = 0xff;
          }
          if (game_state.island_heights[iVar1 + 0x19] == 0) {
            game_state.island_heights[iVar1 + 0x19] = 0xff;
          }
          if (game_state.island_heights[iVar1 + 0x1a] == 0) {
            game_state.island_heights[iVar1 + 0x1a] = 0xff;
          }
        }
        iVar15 = iVar15 + 1;
      } while (iVar15 < 0x18);
      iVar17 = iVar17 + 0x19;
    } while (iVar17 < 600);
    object->substate = 1;
    object->flags2 = object->flags2 | 0x40000000;
    break;
  case 1:
    bVar4 = true;
    pbVar18 = game_state.island_objects;
    bVar7 = true;
    bVar5 = true;
    frame_c.local_4 = 0x32;
    do {
      if (*pbVar18 != 0) {
        building = (T_building *)0x0;
        local_10 = 0;
        local_1c = CONCAT13(pbVar18[4] + cStack_15,CONCAT12(pbVar18[2] + cVar9,(undefined2)local_1c)
                           ) & 0xfefeffff;
        PART(frame_c.local_c.x,0,1) = '\0';
        PART(frame_c.local_c.x,1,1) = PART(local_1c,2,1);
        frame_c.local_c.y = (ushort)PART(local_1c,3,1) << 8;
        iVar17 = calc_point_height((ushort)PART(local_1c,2,1) << 8,
                                   (short)CONCAT21(frame_c.local_c.height,PART(local_1c,3,1)) << 8);
        frame_c.local_c.height = (short)iVar17;
        bVar2 = pbVar18[5];
        if (*pbVar18 == 2) {
          *(int *)creation_args_top = (int)((uint)bVar2 * 0x10) >> 9;
          *(undefined4 *)&creation_args_top->field_0x4 = 0;
          creation_args_top->unit_ptr = (T_object *)0x6;
          *(undefined4 *)&creation_args_top->field_0xc = 0xffffffff;
          *(undefined4 *)&creation_args_top->field_0x10 = 0;
          creation_args_top = creation_args_top + 1;
          has_creation_args = 1;
          building = (T_building *)create_object(2,pbVar18[1],object->field_0x72,&frame_c.local_c);
          if (building != (T_building *)0x0) {
            building->progress = object->id;
            mark_shape_cells(building,1);
            uStack_14 = 0;
            uStack_13 = 0;
            uStack_12 = 0;
            if (((building->annex != 0) &&
                (poVar13 = object_by_id[building->annex], (poVar13->flags2 & 1) == 0)) &&
               (poVar13->class != 0)) {
              uStack_14 = SUB41(poVar13,0);
              uStack_13 = (undefined1)((uint)poVar13 >> 8);
              uStack_12 = (undefined2)((uint)poVar13 >> 0x10);
            }
            local_10 = CONCAT22(uStack_12,CONCAT11(uStack_13,uStack_14));
            if (local_10 != 0) {
              if ((*(byte *)(local_10 + 0xe) & 0x10) == 0) {
                empty_unit_function(local_10);
                poVar13 = (T_object *)CONCAT22(uStack_12,CONCAT11(uStack_13,uStack_14));
                poVar13->state = 10;
                init_object_state(poVar13);
              }
              *(ushort *)(CONCAT22(uStack_12,CONCAT11(uStack_13,uStack_14)) + 0xa4) = object->id;
            }
            show_damaged_building(building);
            ensure_repair_plan(building);
            plan = (T_building_plan *)0x0;
            if (((building->plan != 0) &&
                (pbVar3 = (T_building_plan *)object_by_id[building->plan], (pbVar3->flags2 & 1) == 0))
               && (pbVar3->class != 0)) {
              plan = pbVar3;
            }
            if (plan != (T_building_plan *)0x0) {
              change_plan_timber(plan,-(uint)*(ushort *)
                                              &unit_type_array_building[building->model].field_0x1c)
              ;
            }
            goto LAB_004792bf;
          }
LAB_004792c3:
          if (local_10 == 0) goto LAB_0047932c;
        }
        else {
          if ((*pbVar18 == 5) && ((unit_type_array_scenery[pbVar18[1]].flags & 0x400000) == 0)) {
            building = (T_building *)create_object(5,pbVar18[1],0xff,&frame_c.local_c);
            if (building == (T_building *)0x0) goto LAB_004792c3;
            building->angle = (ushort)((uint)bVar2 * 0x10);
            if ((building->flags2 & 0x100000) == 0) {
              empty_unit_function(building);
              building->state = 0xd;
              init_object_state((T_object *)building);
            }
            *(ushort *)((int)&building->annex + 1) = object->id;
          }
LAB_004792bf:
          if (building == (T_building *)0x0) goto LAB_004792c3;
        }
        pbVar18[5] = 0xff;
        if (building != (T_building *)0x0) {
          bVar2 = pbVar18[3];
          building->support_height = (ushort)bVar2;
          building->height = object->support_height + (ushort)bVar2;
        }
        if (local_10 != 0) {
          bVar2 = *(byte *)((uint)(pbVar18[4] >> 1) * 0x19 + 0x96a4bf + (uint)(pbVar18[2] >> 1));
          uVar12 = (ushort)bVar2;
          if (bVar2 == 0xff) {
            uVar12 = 0;
          }
          *(ushort *)(local_10 + 0x1c) = uVar12;
          *(ushort *)(local_10 + 0x41) = object->support_height + uVar12;
        }
      }
LAB_0047932c:
      pbVar18 = pbVar18 + 6;
      frame_c.local_4 = frame_c.local_4 + -1;
    } while (frame_c.local_4 != 0);
    object->substate = 3;
    object->flags2 = object->flags2 | 0x40000000;
    frame_c.local_4 = 0;
    break;
  case 3:
    bVar4 = true;
    sVar16 = object->support_height + 4;
    bVar7 = true;
    object->support_height = sVar16;
    bVar5 = true;
    if (-1 < sVar16) {
      object->flags2 = object->flags2 | 0x40000000;
      object->support_height = 0;
      object->substate = 4;
    }
    break;
  case 4:
    local_10 = 0x96a730;
    frame_c.local_4 = 0x32;
    do {
      if (*(char *)(local_10 + 5) == -1) {
        cVar10 = *(char *)(local_10 + 2) + cVar9;
        cVar11 = *(char *)(local_10 + 4) + cStack_15;
        uVar14 = (CONCAT11(cVar11,cVar10) & 0xfe) * 2 | CONCAT11(cVar11,cVar10) & 0xfe00;
        for (poVar13 = object_by_id[(short)(&game_state.cells[0].first_object)[uVar14 * 2]];
            poVar13 != (T_object *)0x0; poVar13 = object_by_id[poVar13->cell_next]) {
          if ((poVar13->flags3 & 0x4000) != 0) {
            if (poVar13->class == 2) {
              detach_linked_object(poVar13,&poVar13->field_0xa4);
              mark_shape_cells(poVar13,0);
              if ((poVar13->flags2 & 0x100000) == 0) {
                empty_unit_function(poVar13);
                poVar13->state = 1;
LAB_00479478:
                init_object_state(poVar13);
              }
            }
            else if (poVar13->class == 5) {
              detach_linked_object(poVar13,&poVar13->field_0x95);
              bVar2 = unit_type_array_scenery[poVar13->model].first_state;
              local_1c = (uint)CONCAT12(bVar2,(undefined2)local_1c);
              if ((poVar13->flags2 & 0x100000) == 0) {
                empty_unit_function(poVar13);
                poVar13->state = bVar2;
                goto LAB_00479478;
              }
            }
          }
        }
        uVar12 = (&game_state.cells[0].building)[uVar14 * 2] & 0x3ff;
        if ((uVar12 != 0) && (poVar13 = object_by_id[uVar12], (poVar13->flags3 & 0x4000) != 0)) {
          if (poVar13->class == 2) {
            detach_linked_object(poVar13,&poVar13->field_0xa4);
            mark_shape_cells(poVar13,0);
            if ((poVar13->flags2 & 0x100000) == 0) {
              empty_unit_function(poVar13);
              poVar13->state = 1;
LAB_00479534:
              init_object_state(poVar13);
            }
          }
          else if (poVar13->class == 5) {
            detach_linked_object(poVar13,&poVar13->field_0x95);
            bVar2 = unit_type_array_scenery[poVar13->model].first_state;
            if ((poVar13->flags2 & 0x100000) == 0) {
              empty_unit_function(poVar13);
              poVar13->state = bVar2;
              goto LAB_00479534;
            }
          }
        }
      }
      local_10 = local_10 + 6;
      frame_c.local_4 = frame_c.local_4 + -1;
    } while (frame_c.local_4 != 0);
    frame_c.local_4 = 0x32;
    pbVar18 = game_state.island_objects;
    do {
      if ((*pbVar18 != 0) && (pbVar18[5] != 0xff)) {
        PART(frame_c.local_c.x,1,1) = pbVar18[2] + cVar9 & 0xfe;
        PART(frame_c.local_c.x,0,1) = '\0';
        frame_c.local_c.y = (ushort)(pbVar18[4] + cStack_15 & 0xfe) << 8;
        iVar17 = calc_point_height(((ushort)CONCAT21(frame_c.local_c.y,pbVar18[2] + cVar9) & 0xfe) << 8,
                                   ((ushort)CONCAT21(frame_c.local_c.height,pbVar18[4] + cStack_15) & 0xfffe
                                   ) << 8);
        frame_c.local_c.height = (short)iVar17;
        bVar2 = pbVar18[5];
        poVar13 = create_object(*pbVar18,pbVar18[1],object->field_0x72,&frame_c.local_c);
        if (poVar13 != (T_object *)0x0) {
          poVar13->angle = (ushort)((int)((uint)bVar2 * 0x10) >> 9);
        }
      }
      pbVar18 = pbVar18 + 6;
      frame_c.local_4 = frame_c.local_4 + -1;
    } while (frame_c.local_4 != 0);
    object->substate = 5;
    object->flags2 = object->flags2 | 0x40000000;
    frame_c.local_4 = 0;
    break;
  case 5:
    bVar8 = true;
    remove_object(object);
  }
  if (((bVar5) || (bVar6)) || (bVar4)) {
    local_10 = 0x19;
    uStack_14 = 0xbf;
    uStack_13 = 0xa4;
    uStack_12 = 0x96;
    do {
      local_16 = cVar9;
      for (frame_c.local_4 = 0x19; frame_c.local_4 != 0; frame_c.local_4 = frame_c.local_4 + -1) {
        uVar14 = (CONCAT11(cStack_15,local_16) & 0xfe) * 2 | CONCAT11(cStack_15,local_16) & 0xfe00;
        if ((bVar5) &&
           (bVar2 = *(byte *)CONCAT22(uStack_12,CONCAT11(uStack_13,uStack_14)), bVar2 != 0)) {
          iVar17 = (int)object->support_height;
          if (bVar2 != 0xff) {
            iVar17 = iVar17 + (uint)bVar2;
          }
          if (iVar17 < 0) {
            iVar17 = 0;
          }
          if ((bVar7) && ((&game_state.cells[0].height)[uVar14 * 2] != iVar17)) {
            queue_terrain_update
                      (CONCAT13(uStack_13,CONCAT12(uStack_14,CONCAT11(cStack_15,local_16))),2,1);
          }
          (&game_state.cells[0].height)[uVar14 * 2] = (short)iVar17;
          if ((0 < (short)iVar17) && (*(short *)&object->field_0x70 == 0)) {
            *(undefined2 *)&object->field_0x70 = 1;
            play_sound(object,0xb0,0);
          }
        }
        if ((bVar6) || (bVar4)) {
          for (poVar13 = object_by_id[(short)(&game_state.cells[0].first_object)[uVar14 * 2]];
              poVar13 != (T_object *)0x0; poVar13 = object_by_id[poVar13->cell_next]) {
            if ((poVar13->flags4 & 0x40000000) == 0) {
              bVar2 = poVar13->class;
              if (bVar2 == 2) {
                if (!bVar4) {
                  if ((poVar13->flags2 & 0x100000) == 0) {
                    empty_unit_function(poVar13);
                    poVar13->state = 3;
                    init_object_state(poVar13);
                  }
                  poVar13->substate = 1;
                  poVar13->flags2 = poVar13->flags2 | 0x40000000;
                }
              }
              else if (bVar2 == 5) {
                if ((poVar13->flags3 & 0x4000) == 0) goto LAB_0047976a;
              }
              else if ((bVar2 == 9) && (!bVar4)) {
LAB_0047976a:
                delete_object(poVar13);
              }
            }
          }
        }
        iVar17 = CONCAT22(uStack_12,CONCAT11(uStack_13,uStack_14)) + 1;
        uStack_14 = (undefined1)iVar17;
        uStack_13 = (undefined1)((uint)iVar17 >> 8);
        uStack_12 = (undefined2)((uint)iVar17 >> 0x10);
        local_16 = local_16 + '\x02';
      }
      local_10 = local_10 + -1;
      cStack_15 = cStack_15 + '\x02';
    } while (local_10 != 0);
  }
  if (bVar8) {
    queue_terrain_update(local_1c,0xe,1);
  }
  sVar16 = *(short *)&object->field_0x6c + 1;
  *(short *)&object->field_0x6c = sVar16;
  if (sVar16 < 0x23) {
    iVar15 = (int)sVar16;
    iVar17 = 0x22;
  }
  else {
    iVar17 = 0x20;
    if (sVar16 < 0xcf) goto LAB_00479808;
    iVar15 = 0x113 - sVar16;
    iVar17 = 0x45;
  }
  iVar17 = (iVar15 << 5) / iVar17;
LAB_00479808:
  load_level_flags = load_level_flags | 0x40;
  if ((int)(uint)camera_shake < iVar17) {
    camera_shake = (byte)iVar17;
  }
  return (byte)iVar17;
}
