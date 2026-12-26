#include "../original.h"

// 00515710
/* Lower the ground in front of a finished boat house to water until it reaches the sea */

void step_dock_lane(T_object *object)

{
  uint *puVar1;
  T_building *pbVar2;
  bool bVar3;
  bool bVar4;
  undefined2 uVar5;
  char cVar6;
  char cVar7;
  char cVar8;
  ushort uVar9;
  int iVar10;
  uint uVar11;
  byte bVar12;
  ushort uVar13;
  T_building *pbVar14;
  int iVar15;
  byte *pbVar16;
  int iVar17;
  undefined4 local_352;
  undefined2 local_34e;
  undefined4 local_34c;
  undefined4 local_348;
  struct __attribute__((packed)) { undefined8 local_344; int local_33c; int local_338; T_shape_entry * local_334; byte * local_330; uint local_32c; uint local_328; T_position local_324; char gap_31c[2]; ushort local_31c; byte local_31a[794]; } frame_344;

  pbVar14 = (T_building *)0x0;
  bVar4 = false;
  frame_344.local_324.height = CONCAT11((char)(object->y >> 8),(char)(object->x >> 8));
  uVar13 = (&game_state.cells[0].building)
           [(((ushort)frame_344.local_324.height & 0xfe) * 2 | (ushort)frame_344.local_324.height & 0xfe00) * 2] & 0x3ff
  ;
  if (((uVar13 != 0) && (pbVar2 = (T_building *)object_by_id[uVar13], (pbVar2->flags2 & 1) == 0)) &&
     (pbVar2->class != 0)) {
    pbVar14 = pbVar2;
  }
  if (((pbVar14 == (T_building *)0x0) || (pbVar14->class != 2)) || (pbVar14->state != 2)) {
    bVar4 = true;
  }
  else {
    iVar15 = *(short *)&object->field_0x6c + 0x300;
    building_inside_point(pbVar14,(short *)&frame_344.local_324);
    move_by_angle(&frame_344.local_324,pbVar14->angle,-0x300);
    frame_344.local_338 = (int)(short)((int)((int)(short)pbVar14->angle +
                                  ((int)(short)pbVar14->angle >> 0x1f & 0x1ffU)) >> 9);
    local_352 = CONCAT31(((B3 *)((uint8_t *)&(local_352) + 1))->v,(char)(pbVar14->anchor_x >> 8)) & 0xfffffffe;
    local_352 = CONCAT22(PART(local_352,2,2),
                         CONCAT11((char)(pbVar14->anchor_y >> 8),(undefined1)local_352)) &
                0xfffffeff;
    frame_344.local_334 = shapes + objs0_mem[(short)pbVar14->sprite].shapes[frame_344.local_338];
    PART(local_34c,0,1) = (char)local_352;
    PART(local_34c,1,1) = (char)(local_352 >> 8);
    PART(local_34c,0,2) =
         CONCAT11(PART(local_34c,1,1) - frame_344.local_334->origin_y,(char)local_34c - frame_344.local_334->origin_x);
    shape_cells((int)objs0_mem[(short)pbVar14->sprite].shapes[frame_344.local_338],(ushort)local_34c,
                &frame_344.local_324.height,&frame_344.local_33c);
    PART(frame_344.local_344,4,4) = 0;
    bVar3 = false;
    frame_344.local_32c = 0;
    frame_344.local_328 = 0;
    if (0 < frame_344.local_33c) {
      pbVar16 = frame_344.local_31a;
      do {
        if (bVar3) break;
        if ((*pbVar16 & 0x80) != 0) {
          local_34e = *(ushort *)(pbVar16 + -2);
          iVar17 = 0;
          local_34c = (uint)local_34e;
          do {
            if (bVar3) break;
            switch((char)frame_344.local_338 + 1U & 3) {
            case 0:
              local_34e = CONCAT11(PART(local_34e,1,1) + '\x02',(char)local_34e);
              break;
            case 1:
              local_34e = CONCAT11(PART(local_34e,1,1),(char)local_34e + '\x02');
              break;
            case 2:
              local_34e = CONCAT11(PART(local_34e,1,1) + -2,(char)local_34e);
              break;
            case 3:
              local_34e = CONCAT11(PART(local_34e,1,1),(char)local_34e + -2);
            }
            cVar8 = PART(local_34c,1,1);
            switch((char)frame_344.local_338 - 1U & 3) {
            case 0:
              PART(local_34c,0,2) = CONCAT11(cVar8 + '\x02',(char)local_34c);
              local_34c = (uint)(ushort)local_34c;
              break;
            case 1:
              local_34c = CONCAT31(((B3 *)((uint8_t *)&(local_34c) + 1))->v,(char)local_34c + '\x02');
              break;
            case 2:
              PART(local_34c,0,2) = CONCAT11(cVar8 + -2,(char)local_34c);
              local_34c = (uint)(ushort)local_34c;
              break;
            case 3:
              local_34c = CONCAT31(((B3 *)((uint8_t *)&(local_34c) + 1))->v,(char)local_34c + -2);
            }
            uVar9 = (&game_state.cells[0].building)
                    [((local_34e & 0xfe) * 2 | local_34e & 0xfe00) * 2] & 0x3ff;
            if ((uVar9 != 0) && ((uint)uVar13 != (uint)uVar9)) {
              bVar3 = true;
              frame_344.local_32c = (uint)uVar9;
            }
            uVar9 = (&game_state.cells[0].building)
                    [((local_34c & 0xfe) * 2 | local_34c & 0xfe00) * 2] & 0x3ff;
            if ((uVar9 != 0) && ((uint)uVar13 != (uint)uVar9)) {
              bVar3 = true;
              frame_344.local_328 = (uint)uVar9;
            }
            iVar17 = iVar17 + 1;
          } while (iVar17 < 3);
        }
        pbVar16 = pbVar16 + 8;
        PART(frame_344.local_344,4,4) = PART(frame_344.local_344,4,4) + 1;
      } while (PART(frame_344.local_344,4,4) < frame_344.local_33c);
    }
    PART(frame_344.local_344,4,4) = 0;
    if (0 < frame_344.local_33c) {
      frame_344.local_330 = frame_344.local_31a;
      do {
        if ((*frame_344.local_330 & 0x80) != 0) {
          local_348 = 6;
          local_352 = CONCAT22(*(undefined2 *)(frame_344.local_330 + -2),(undefined2)local_352);
          cVar8 = (char)frame_344.local_338;
          do {
            iVar17 = 0;
            do {
              local_34e = PART(local_352,2,2);
              uVar13 = local_34e;
              PART(local_34e,0,1) = (char)(local_352 >> 0x10);
              cVar6 = (char)local_34e;
              PART(local_34e,1,1) = (char)(local_352 >> 0x18);
              cVar7 = PART(local_34e,1,1);
              if (iVar17 == 1) {
                switch(cVar8 + 1U & 3) {
                case 0:
sw_00515a4e_caseD_0:
                  local_34e = CONCAT11(PART(local_34e,1,1) + '\x02',(char)local_34e);
                  uVar13 = local_34e;
                  break;
                case 1:
sw_00515a4e_caseD_1:
                  local_34e = CONCAT11(PART(local_34e,1,1),(char)local_34e + '\x02');
                  uVar13 = local_34e;
                  break;
                case 2:
sw_00515a4e_caseD_2:
                  local_34e = CONCAT11(PART(local_34e,1,1) + -2,(char)local_34e);
                  uVar13 = local_34e;
                  break;
                case 3:
sw_00515a4e_caseD_3:
                  local_34e = CONCAT11(PART(local_34e,1,1),(char)local_34e + -2);
                  uVar13 = local_34e;
                }
              }
              else if (iVar17 == 2) {
                switch(cVar8 - 1U & 3) {
                case 0:
                  goto sw_00515a4e_caseD_0;
                case 1:
                  goto sw_00515a4e_caseD_1;
                case 2:
                  goto sw_00515a4e_caseD_2;
                case 3:
                  goto sw_00515a4e_caseD_3;
                }
              }
              local_34e = uVar13;
              PART(frame_344.local_344,0,2) = (local_34e & 0xfe) << 8;
              PART(frame_344.local_344,2,2) = local_34e & 0xfe00;
              iVar10 = calc_squared_distance_toroidal(&frame_344.local_324,(T_position *)&frame_344.local_344);
              if (iVar10 <= iVar15 * iVar15) {
                uVar11 = (local_34e & 0xfe) * 2 | local_34e & 0xfe00;
                puVar1 = &game_state.cells[0].flags + uVar11;
                *puVar1 = *puVar1 & 0xfbffffff;
                (&game_state.cells[0].cliff)[uVar11 * 4] = 0;
                session_flags = session_flags | 0x80;
                step_terrain_height(puVar1,0,8,CONCAT31((int3)(uVar11 >> 8),!bVar3));
              }
              iVar17 = iVar17 + 1;
            } while (iVar17 < 3);
            uVar5 = (undefined2)local_352;
            switch(cVar8) {
            case '\0':
              local_352 = CONCAT13(cVar7 + '\x02',(undefined3)local_352);
              break;
            case '\x01':
              ((B3 *)((uint8_t *)&(local_352) + 0))->v = CONCAT12(cVar6 + '\x02',uVar5);
              local_352 = CONCAT13(cVar7,(undefined3)local_352);
              break;
            case '\x02':
              local_352 = CONCAT13(cVar7 + -2,(undefined3)local_352);
              break;
            case '\x03':
              ((B3 *)((uint8_t *)&(local_352) + 0))->v = CONCAT12(cVar6 + -2,uVar5);
              local_352 = CONCAT13(cVar7,(undefined3)local_352);
            }
            local_348 = local_348 + -1;
          } while (local_348 != 0);
        }
        frame_344.local_330 = frame_344.local_330 + 8;
        PART(frame_344.local_344,4,4) = PART(frame_344.local_344,4,4) + 1;
      } while (PART(frame_344.local_344,4,4) < frame_344.local_33c);
    }
    *(short *)&object->field_0x6c = *(short *)&object->field_0x6c + *(short *)&object->field_0x70;
    *(short *)&object->field_0x70 = *(short *)&object->field_0x70 + 0x60;
    cVar8 = dock_lane_is_clear(&frame_344.local_324.height,frame_344.local_33c,frame_344.local_338);
    if (cVar8 != '\0') {
      bVar4 = true;
      bVar12 = frame_344.local_334->depth;
      if (frame_344.local_334->depth <= frame_344.local_334->width) {
        bVar12 = frame_344.local_334->width;
      }
      queue_terrain_update(local_352,bVar12 + 1,1);
      process_terrain_updates();
      if (bVar3) {
        if (frame_344.local_32c != 0) {
          pbVar14 = (T_building *)object_by_id[frame_344.local_32c];
          building_outside_point(pbVar14,(short *)&frame_344.local_344);
          PART(local_348,0,2) = CONCAT11((char)(PART(frame_344.local_344,2,2) >> 8),(char)((ushort)frame_344.local_344 >> 8));
          if ((terrain_categories
               [(&game_state.cells[0].category)
                [(((ushort)local_348 & 0xfe) * 2 | (ushort)local_348 & 0xfe00) * 4] & 0xf].kind & 1)
              == 0) {
            *(byte *)&pbVar14->building_flags = (byte)pbVar14->building_flags | 0x40;
            pbVar14->damage = unit_type_array_building[pbVar14->model].damage_per_log - 0x80;
          }
        }
        if (frame_344.local_328 != 0) {
          pbVar14 = (T_building *)object_by_id[frame_344.local_328];
          building_outside_point(pbVar14,(short *)&frame_344.local_344);
          PART(local_348,0,2) = CONCAT11((char)(PART(frame_344.local_344,2,2) >> 8),(char)((ushort)frame_344.local_344 >> 8));
          if ((terrain_categories
               [(&game_state.cells[0].category)
                [(((ushort)local_348 & 0xfe) * 2 | (ushort)local_348 & 0xfe00) * 4] & 0xf].kind & 1)
              == 0) {
            *(byte *)&pbVar14->building_flags = (byte)pbVar14->building_flags | 0x40;
            pbVar14->damage = unit_type_array_building[pbVar14->model].damage_per_log - 0x80;
          }
        }
      }
      else {
        notify_terrain_objects(1,local_352,bVar12 + 1,0xffffffff);
      }
    }
  }
  if (bVar4) {
    remove_object(object);
  }
  return;
}
