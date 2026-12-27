#include "../original.h"

// 00510120
/* WARNING: Removing unreachable block (ram,0x00510a3d) */
/* WARNING: Removing unreachable block (ram,0x00510215) */
/* WARNING: Removing unreachable block (ram,0x0051021f) */
/* WARNING: Removing unreachable block (ram,0x00510a47) */
/* Swarm: wander, sting, enter buildings, fly the insects */

void step_swarm(T_object *object)

{
  undefined1 *puVar1;
  ushort uVar2;
  T_building *pbVar3;
  T_person *ppVar4;
  uint uVar5;
  bool bVar6;
  T_object *poVar7;
  byte bVar8;
  byte bVar9;
  undefined1 uVar10;
  undefined1 uVar11;
  ushort uVar12;
  short sVar13;
  int iVar14;
  short *psVar15;
  T_object *poVar16;
  uint uVar17;
  ushort *puVar18;
  int iVar19;
  T_building *object_00;
  T_person *ppVar20;
  uint uVar21;
  T_object *object_01;
  byte bStack_3e;
  byte bStack_3d;
  undefined2 local_3c;
  struct __attribute__((packed)) { undefined4 local_28; uint local_24; uint local_20; uint local_1c; uint local_18; uint local_14; int local_10; int local_c; T_position local_8; char tail[2]; } frame_28;

  if ((object->flags4 & 0x10) == 0) {
    play_sound(object,0xa4,0x40);
  }
  switch(object->substate) {
  case 0:
    create_swarm_insects(object);
    break;
  case 1:
    object->flags2 = object->flags2 | 0x80;
    object->speed = 0x50;
    puVar1 = &object->field_0x75;
    iVar19 = calc_squared_distance_toroidal((T_position *)puVar1,(T_position *)&object->x);
    if (iVar19 < 0x900001) {
      sVar13 = *(short *)&object->field_0x70;
      *(short *)&object->field_0x70 = sVar13 + -1;
      if (sVar13 == 0) {
        uVar17 = game_state.random * 0x24a1 + 0x24df;
        uVar21 = uVar17 >> 0xd;
        frame_28.local_1c = uVar21 | uVar17 * 0x80000;
        game_state.random = frame_28.local_1c;
        *(ushort *)&object->field_0x70 = (ushort)uVar21 & 0x1f;
        uVar21 = game_state.random * 0x24a1 + 0x24df;
        uVar21 = uVar21 >> 0xd | uVar21 * 0x80000;
        game_state.random = uVar21;
        frame_28.local_20 = uVar21;
        goto LAB_005102d4;
      }
    }
    else {
      uVar17 = game_state.random * 0x24a1 + 0x24df;
      uVar21 = uVar17 >> 0xd;
      frame_28.local_14 = uVar21 | uVar17 * 0x80000;
      game_state.random = frame_28.local_14;
      *(ushort *)&object->field_0x70 = (ushort)uVar21 & 0x1f;
      uVar21 = game_state.random * 0x24a1 + 0x24df;
      uVar5 = uVar21 >> 0xd;
      game_state.random = uVar5 | uVar21 * 0x80000;
      uVar21 = (uint)(ushort)(*(short *)puVar1 - object->x);
      uVar17 = (uint)(ushort)(*(short *)&object->field_0x77 - object->y);
      if (0x7fff < uVar21) {
        uVar21 = uVar21 - 0x10000;
      }
      if (0x7fff < uVar17) {
        uVar17 = uVar17 - 0x10000;
      }
      frame_28.local_18 = game_state.random;
      sVar13 = calc_angle(uVar21,-uVar17);
      uVar21 = (uint)(ushort)((sVar13 + ((ushort)uVar5 & 0x7f)) - 0x40);
LAB_005102d4:
      object->flags2 = object->flags2 | 0x1000;
      object->turn_to_x = (ushort)uVar21 & 0x7ff;
    }
    if ((object->field_0x6c & 0x3f) == 0) {
      frame_28.local_10 = 1;
      bVar8 = (byte)((ushort)*(undefined2 *)puVar1 >> 8);
      bStack_3e = bVar8 & 0xfe;
      iVar19 = 0;
      bVar9 = (byte)((ushort)*(undefined2 *)&object->field_0x77 >> 8);
      bStack_3d = bVar9 & 0xfe;
LAB_00510312:
      if (frame_28.local_10 != 0) {
        uVar12 = spiral_cell(CONCAT22(local_3c,CONCAT11(bVar9,bVar8)) & 0xfffffefe,iVar19,0);
        for (poVar16 = object_by_id
                       [(short)(&game_state.cells[0].first_object)
                               [((uVar12 & 0xfe) * 2 | uVar12 & 0xfe00) * 2]];
            poVar16 != (T_object *)0x0; poVar16 = object_by_id[poVar16->cell_next]) {
          if ((poVar16->class == 2) && (poVar16->tribe != object->tribe)) {
            iVar14 = 0;
            psVar15 = (short *)&object->field_0x79;
            while ((int)*psVar15 != (uint)poVar16->id) {
              psVar15 = psVar15 + 1;
              iVar14 = iVar14 + 1;
              if (9 < iVar14) {
                psVar15 = (short *)&object->field_0x79;
                uVar12 = poVar16->id;
                uVar21 = 0;
                *(ushort *)&object->field_0x73 = uVar12;
                goto LAB_005103aa;
              }
            }
          }
        }
        goto LAB_0051040f;
      }
      break;
    }
    break;
  case 2:
    object_00 = (T_building *)0x0;
    if (((*(ushort *)&object->field_0x73 != 0) &&
        (pbVar3 = (T_building *)object_by_id[*(ushort *)&object->field_0x73],
        (pbVar3->flags2 & 1) == 0)) && (pbVar3->class != 0)) {
      object_00 = pbVar3;
    }
    if (object_00 != (T_building *)0x0) {
      switch(object->field_0x8d) {
      case 0:
        object->field_0x8d = 1;
        break;
      case 1:
        building_outside_point(object_00,(short *)&frame_28.local_28);
        object->field_0x8d = 2;
        object->goal_x = (undefined2)frame_28.local_28;
        object->goal_y = PART(frame_28.local_28,2,2);
        uVar21 = object->flags2;
        object->flags2 = uVar21 | 0x1000;
        object->flags2 = uVar21 & 0xffffff7f | 0x1000;
        break;
      case 2:
        uVar21 = (int)(short)object->goal_x - (int)(short)object->x;
        uVar17 = (int)uVar21 >> 0x1f;
        if (((int)((uVar21 ^ uVar17) - uVar17) < 0x70) &&
           (uVar21 = (int)(short)object->goal_y - (int)(short)object->y,
           uVar17 = (int)uVar21 >> 0x1f, (int)((uVar21 ^ uVar17) - uVar17) < 0x70)) {
          object->field_0x8d = 3;
        }
        break;
      case 3:
        building_inside_point(object_00,(short *)&frame_28.local_28);
        poVar16 = object_by_id[*(ushort *)&object->field_0x6e];
        if (object_by_id[0] < poVar16) {
          do {
            poVar16->substate = 1;
            uVar12 = object->goal_y;
            poVar16->waypoint_x = object->goal_x;
            poVar16->waypoint_y = uVar12;
            poVar16->goal_x = (undefined2)frame_28.local_28;
            poVar16->goal_y = PART(frame_28.local_28,2,2);
            poVar16 = object_by_id[*(ushort *)&poVar16->field_0x6e];
          } while (object_by_id[0] < poVar16);
        }
        object->flags2 = object->flags2 | 0x4000;
        object->field_0x8d = 4;
        break;
      case 4:
        bVar6 = true;
        for (poVar16 = object_by_id[*(ushort *)&object->field_0x6e]; object_by_id[0] < poVar16;
            poVar16 = object_by_id[*(ushort *)&poVar16->field_0x6e]) {
          if ((poVar16->render_flags & 0x10) == 0) {
            bVar6 = false;
            break;
          }
        }
        if (bVar6) {
          object->field_0x8d = 5;
        }
        break;
      case 5:
        if (object_00->inside != 0) {
          frame_28.local_c = 6;
          puVar18 = object_00->occupants;
          do {
            ppVar20 = (T_person *)0x0;
            if (((*puVar18 != 0) &&
                (ppVar4 = (T_person *)object_by_id[*puVar18], (ppVar4->flags2 & 1) == 0)) &&
               (ppVar4->class != 0)) {
              ppVar20 = ppVar4;
            }
            if (ppVar20 != (T_person *)0x0) {
              leave_building_slot((T_object *)object_00,(int)ppVar20);
              uVar21 = ppVar20->flags2;
              ppVar20->flags2 = uVar21 & 0xffffffef;
              if ((uVar21 & 0x100000) == 0) {
                ppVar20->previous_state = ppVar20->state;
                empty_unit_function(ppVar20);
                ppVar20->state = 0x1a;
                init_object_state((T_object *)ppVar20);
              }
              if ((ppVar20->flags4 & 0x800) != 0) {
                delete_object(ppVar20);
              }
              damage_person(ppVar20,object->tribe,swarm_damage,'\0');
              if (ppVar20->model == 5) {
                drop_spy_disguise(ppVar20);
              }
            }
            puVar18 = puVar18 + 1;
            frame_28.local_c = frame_28.local_c + -1;
          } while (frame_28.local_c != 0);
        }
        object->field_0x8d = 6;
        *(undefined2 *)&object->field_0x70 = 4;
        break;
      case 6:
        sVar13 = *(short *)&object->field_0x70 + -1;
        *(short *)&object->field_0x70 = sVar13;
        if (sVar13 < 1) {
          object->field_0x8d = 7;
        }
        break;
      case 7:
        poVar16 = object_by_id[*(ushort *)&object->field_0x6e];
        if (object_by_id[0] < poVar16) {
          do {
            iVar19 = 5;
            poVar16->substate = 3;
            psVar15 = (short *)&poVar16->field_0x76;
            do {
              uVar17 = game_state.random * 0x24a1 + 0x24df;
              uVar21 = uVar17 >> 0xd;
              game_state.random = uVar21 | uVar17 * 0x80000;
              *psVar15 = ((ushort)uVar21 & 0x1ff) - 0x100;
              uVar17 = game_state.random * 0x24a1 + 0x24df;
              uVar21 = uVar17 >> 0xd;
              game_state.random = uVar21 | uVar17 * 0x80000;
              iVar19 = iVar19 + -1;
              psVar15[1] = ((ushort)uVar21 & 0x1ff) - 0x100;
              psVar15 = psVar15 + 2;
            } while (iVar19 != 0);
            poVar16 = object_by_id[*(ushort *)&poVar16->field_0x6e];
          } while (object_by_id[0] < poVar16);
        }
        object->field_0x8d = 8;
        break;
      case 8:
        bVar6 = true;
        for (poVar16 = object_by_id[*(ushort *)&object->field_0x6e]; object_by_id[0] < poVar16;
            poVar16 = object_by_id[*(ushort *)&poVar16->field_0x6e]) {
          if ((poVar16->render_flags & 0x10) != 0) {
            bVar6 = false;
            break;
          }
        }
        if (bVar6) {
          object->field_0x8d = 9;
        }
        break;
      case 9:
        poVar16 = object_by_id[*(ushort *)&object->field_0x6e];
        if (object_by_id[0] < poVar16) {
          do {
            uVar17 = game_state.random * 0x24a1 + 0x24df;
            uVar21 = uVar17 >> 0xd;
            game_state.random = uVar21 | uVar17 * 0x80000;
            poVar16->push_x = (ushort)uVar21 & 0x7f;
            uVar17 = game_state.random * 0x24a1 + 0x24df;
            uVar21 = uVar17 >> 0xd;
            game_state.random = uVar21 | uVar17 * 0x80000;
            poVar16->push_height = (ushort)uVar21 & 0x7f;
            uVar17 = game_state.random * 0x24a1 + 0x24df;
            uVar21 = uVar17 >> 0xd;
            game_state.random = uVar21 | uVar17 * 0x80000;
            poVar16->push_y = (ushort)uVar21 & 0x7f;
            poVar16 = object_by_id[*(ushort *)&poVar16->field_0x6e];
          } while (object_by_id[0] < poVar16);
        }
        object->substate = 1;
        object->flags2 = object->flags2 & 0xffffbfff;
      }
      break;
    }
    goto LAB_005108b2;
  case 3:
    if (object->field_0x8d != 'd') break;
LAB_005108b2:
    object->substate = 1;
  }
switchD_0051014f_default:
  if ((object->field_0x6c & 7) == 0) {
    iVar19 = 0;
    uVar10 = (undefined1)(object->x >> 8);
    uVar11 = (undefined1)(object->y >> 8);
    do {
      if (iVar19 == 0) {
        uVar2 = CONCAT11(uVar11,uVar10) & 0xfefe;
        uVar12 = CONCAT11(uVar11,uVar10) & 0xfefe;
      }
      else {
        uVar12 = spiral_cell(CONCAT13(bStack_3d,CONCAT12(bStack_3e,CONCAT11(uVar11,uVar10))) &
                             0xfffffefe,iVar19 + -1,0);
        uVar2 = uVar12;
      }
      uVar12 = (&game_state.cells[0].first_object)[((uVar2 & 0xfe) * 2 | uVar12 & 0xfe00) * 2];
      if (uVar12 != 0) {
        for (ppVar20 = (T_person *)object_by_id[(short)uVar12]; ppVar20 != (T_person *)0x0;
            ppVar20 = (T_person *)object_by_id[ppVar20->cell_next]) {
          if ((((ppVar20->class == 1) && ((ppVar20->flags2 & 0x800000) == 0)) &&
              (ppVar20->state != 0x17)) &&
             ((ppVar20->tribe != object->tribe &&
              ((person_types[ppVar20->model].flags & 0x100) == 0)))) {
            leave_vehicle(ppVar20,'\x01');
            if ((ppVar20->flags4 & 0x800) == 0) {
              if ((ppVar20->flags2 & 0x100000) == 0) {
                ppVar20->previous_state = ppVar20->state;
                empty_unit_function(ppVar20);
                ppVar20->state = 0x1a;
                init_object_state((T_object *)ppVar20);
              }
              if (ppVar20->model == 5) {
                drop_spy_disguise(ppVar20);
              }
              damage_person(ppVar20,object->tribe,swarm_damage,'\0');
            }
            else {
              delete_object(ppVar20);
            }
          }
        }
      }
      iVar19 = iVar19 + 1;
    } while (iVar19 < 8);
  }
  if ((object->flags2 & 0x4000) == 0) {
    if ((object->flags2 & 0x80) == 0) {
      uVar21 = (uint)(ushort)(object->goal_x - object->x);
      uVar17 = (uint)(ushort)(object->goal_y - object->y);
      if (0x7fff < uVar21) {
        uVar21 = uVar21 - 0x10000;
      }
      if (0x7fff < uVar17) {
        uVar17 = uVar17 - 0x10000;
      }
      uVar12 = calc_angle(uVar21,-uVar17);
      uVar12 = uVar12 & 0x7ff;
    }
    else {
      uVar12 = object->turn_to_x;
    }
    frame_28.local_8.height = object->height;
    frame_28.local_8.x = object->x;
    frame_28.local_8.y = object->y;
    move_by_angle(&frame_28.local_8,uVar12,object->speed);
    move_object(object,&frame_28.local_8);
    iVar19 = calc_point_height(object->x,object->y);
    object->height = (short)iVar19;
    object->flags4 = object->flags4 & 0xfffffbff;
    object->height = object->height + 200;
  }
  poVar7 = object_by_id[*(ushort *)&object->field_0x6e];
  poVar16 = object;
  while (object_01 = poVar7, object_01 != (T_object *)0x0) {
    switch(object_01->substate) {
    case 0:
      fly_insect_near_swarm(object_01,object);
      break;
    case 1:
      fade_insect_offsets(object_01);
      iVar19 = fly_insect_to_target(object_01,(short *)&object_01->waypoint_x,1,200);
      if (iVar19 != 0) {
        object_01->substate = 2;
      }
      break;
    case 2:
      iVar19 = fly_insect_to_target(object_01,(short *)&object_01->goal_x,0,200);
      if (iVar19 != 0) {
        *(byte *)&object_01->render_flags = (byte)object_01->render_flags | 0x10;
      }
      break;
    case 3:
      iVar19 = fly_insect_to_target(object_01,(short *)&object_01->waypoint_x,0,200);
      if (iVar19 != 0) {
        object_01->render_flags = object_01->render_flags & 0xffef;
        object_01->substate = 0;
      }
    }
    if ((object_01->id & 0xf) == (int)*(short *)&object->field_0x6c) {
      *(undefined2 *)&poVar16->field_0x6e = *(undefined2 *)&object_01->field_0x6e;
      delete_object(object_01);
      uVar12 = *(ushort *)&poVar16->field_0x6e;
      object_01 = poVar16;
    }
    else {
      uVar12 = *(ushort *)&object_01->field_0x6e;
    }
    poVar16 = object_01;
    poVar7 = object_by_id[uVar12];
  }
  if ((-1 < *(short *)&object->field_0x6c) &&
     (sVar13 = *(short *)&object->field_0x6c + -1, *(short *)&object->field_0x6c = sVar13,
     sVar13 < 1)) {
    poVar16 = object_by_id[*(ushort *)&object->field_0x6e];
    if (object_by_id[0] < poVar16) {
      do {
        delete_object(poVar16);
        poVar16 = object_by_id[*(ushort *)&poVar16->field_0x6e];
      } while (object_by_id[0] < poVar16);
    }
    remove_object(object);
  }
  return;
  while( true ) {
    psVar15 = psVar15 + 1;
    uVar21 = uVar21 + 1;
    if (9 < (int)uVar21) break;
LAB_005103aa:
    if (*psVar15 == 0) goto LAB_005103f7;
  }
  uVar21 = game_state.random * 0x24a1 + 0x24df;
  game_state.random = uVar21 >> 0xd | uVar21 * 0x80000;
  uVar21 = game_state.random % 10;
  frame_28.local_24 = game_state.random;
LAB_005103f7:
  frame_28.local_10 = 0;
  *(ushort *)(&object->field_0x79 + uVar21 * 2) = uVar12;
  object->substate = 2;
  object->field_0x8d = 0;
LAB_0051040f:
  iVar19 = iVar19 + 1;
  if (0xa6 < iVar19) goto switchD_0051014f_default;
  goto LAB_00510312;
}
