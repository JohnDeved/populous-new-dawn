#include "../original.h"

// 00406600
/* Turn of a workshop: count workers, send one for wood, launch the finished boat or balloon */

void step_workshop(T_building *building)

{
  byte *pbVar1;
  sbyte sVar2;
  uint uVar3;
  bool bVar4;
  char cVar5;
  short sVar6;
  ushort uVar7;
  T_object *poVar8;
  int iVar9;
  T_vehicle *vehicle;
  uint uVar10;
  T_person *ppVar11;
  T_object *poVar12;
  ushort *puVar13;
  int iVar14;
  int *piVar15;
  bool bVar16;
  ushort local_396;
  undefined4 local_394;
  int local_390;
  struct __attribute__((packed)) { undefined4 local_38c; ushort local_388; ushort local_386; uint local_384; uint local_380; int local_37c; int local_378; int local_374; uint local_370; int local_36c; short local_368; char gap_364[2]; ushort local_364; char gap_360[2]; ushort local_360; char gap_35c[2]; short local_35c; char gap_358[2]; T_position local_358; char gap_350[2]; T_position local_350; char gap_348[2]; T_position local_348; char gap_340[2]; T_position local_340; char gap_338[2]; int local_338[6]; undefined1 local_320[4]; ushort uStack_31c; ushort local_31a[397]; } frame_38c;

  iVar14 = 0;
  frame_38c.local_378 = 0;
  local_390 = -1;
  building->building_flags = building->building_flags & 0xffdf;
  frame_38c.local_374 = 0;
  if (building->workpiece != 0) {
    poVar8 = object_by_id[building->workpiece];
    poVar12 = (T_object *)0x0;
    if (((poVar8->flags2 & 1) == 0) && (poVar8->class != 0)) {
      poVar12 = poVar8;
    }
    if (poVar12 == (T_object *)0x0) {
      building->workpiece = 0;
    }
  }
  if (building->inside != 0) {
    piVar15 = frame_38c.local_338;
    puVar13 = building->occupants;
    frame_38c.local_36c = 6;
    do {
      uVar7 = *puVar13;
      if (uVar7 != 0) {
        poVar8 = object_by_id[uVar7];
        poVar12 = (T_object *)0x0;
        if (((poVar8->flags2 & 1) == 0) && (poVar8->class != 0)) {
          poVar12 = poVar8;
        }
        if (poVar12 == (T_object *)0x0) {
          leave_building_slot((T_object *)building,(int)object_by_id[(short)uVar7]);
        }
        else {
          if (poVar12->field_0xa9 == '\0') {
            frame_38c.local_378 = frame_38c.local_378 + 1;
            if (local_390 < 0) {
              local_390 = iVar14;
            }
          }
          else {
            frame_38c.local_374 = frame_38c.local_374 + 1;
          }
          *piVar15 = (int)poVar12;
          piVar15 = piVar15 + 1;
          iVar14 = iVar14 + 1;
        }
      }
      puVar13 = puVar13 + 1;
      frame_38c.local_36c = frame_38c.local_36c + -1;
    } while (frame_38c.local_36c != 0);
  }
  if (iVar14 != 0) {
    *(byte *)&building->building_flags = (byte)building->building_flags | 0x20;
    bVar16 = (unit_type_array_building[building->model].flags & 0x200) == 0;
    if (iVar14 < 2) {
      if ((*(char *)(frame_38c.local_338[0] + 0xa9) == '\0') &&
         (local_390 = 0, 0x4f < *(short *)(frame_38c.local_338[0] + 0x70))) {
        *(undefined1 *)(frame_38c.local_338[0] + 0xa8) = 0x1f;
        *(byte *)(frame_38c.local_338[0] + 0x76) = *(byte *)(frame_38c.local_338[0] + 0x76) | 0x10;
      }
    }
    else {
      if (frame_38c.local_374 < (iVar14 + 1) / 2) {
        iVar14 = frame_38c.local_338[local_390];
        *(undefined1 *)(iVar14 + 0xa8) = 0x1f;
        pbVar1 = (byte *)(iVar14 + 0x76);
        *pbVar1 = *pbVar1 | 0x10;
      }
      if (((frame_38c.local_378 != 0) && (building->progress != 0)) && (building->workpiece == 0)) {
        switch(building->model) {
        case 0xd:
        case 0xe:
          frame_38c.local_368 = 0x200;
          frame_38c.local_364 = building->angle & 0x7ff;
          break;
        case 0xf:
        case 0x10:
          frame_38c.local_368 = 0x500;
          frame_38c.local_364 = building->angle - 0x200 & 0x7ff;
        }
        sVar2 = objs0_mem[(short)building->sprite].shapes
                [(short)((int)((int)(short)building->angle +
                              ((int)(short)building->angle >> 0x1f & 0x1ffU)) >> 9)];
        frame_38c.local_348.y = ((short)shapes[sVar2].inside_y + (ushort)shapes[sVar2].origin_y * -4) * 0x40 +
                      building->anchor_y;
        frame_38c.local_348.x = ((short)shapes[sVar2].inside_x + (ushort)shapes[sVar2].origin_x * -4) * 0x40 +
                      building->anchor_x;
        frame_38c.local_348.height = 0;
        move_by_angle(&frame_38c.local_348,frame_38c.local_364,frame_38c.local_368);
        frame_38c.local_388 = frame_38c.local_348.x;
        frame_38c.local_386 = frame_38c.local_348.y;
        frame_38c.local_358.y = frame_38c.local_348.y;
        frame_38c.local_358.height = 0;
        frame_38c.local_358.x = frame_38c.local_348.x;
        *(uint *)creation_args_top = (uint)unit_type_array_building[building->model].product;
        *(undefined4 *)&creation_args_top->field_0x4 = 0;
        creation_args_top->unit_ptr = (T_object *)0x0;
        *(undefined4 *)&creation_args_top->field_0xc = 0;
        *(undefined4 *)&creation_args_top->field_0x10 = 0;
        creation_args_top = creation_args_top + 1;
        has_creation_args = 1;
        poVar8 = create_object(6,7,building->tribe,&frame_38c.local_358);
        if (poVar8 != (T_object *)0x0) {
          building->workpiece = poVar8->id;
        }
      }
    }
    iVar14 = 0;
    if ((-1 < local_390) &&
       ((short)unit_type_array_vehicle[unit_type_array_building[building->model].product].wood <=
        building->progress)) {
      iVar9 = (int)objs0_mem[(short)building->sprite].shapes
                   [(short)((int)((int)(short)building->angle +
                                 ((int)(short)building->angle >> 0x1f & 0x1ffU)) >> 9)];
      uVar7 = CONCAT11((char)(building->anchor_y >> 8),(char)(building->anchor_x >> 8));
      PART(local_394,2,2) = uVar7 & 0xfefe;
      PART(local_394,0,1) = (char)PART(local_394,2,2);
      PART(local_394,1,1) = (char)(PART(local_394,2,2) >> 8);
      PART(local_394,0,2) =
           CONCAT11(PART(local_394,1,1) - shapes[iVar9].origin_y,
                    (char)local_394 - shapes[iVar9].origin_x);
      local_394 = CONCAT22(uVar7,(undefined2)local_394) & 0xfefeffff;
      shape_cells(iVar9,local_394,frame_38c.local_320,&frame_38c.local_37c);
      bVar4 = false;
      if (0 < frame_38c.local_37c) {
        puVar13 = frame_38c.local_31a;
        do {
          if ((*puVar13 & 0x10) != 0) {
            bVar4 = true;
            break;
          }
          puVar13 = puVar13 + 4;
          iVar14 = iVar14 + 1;
        } while (iVar14 < frame_38c.local_37c);
      }
      if (bVar4) {
        building->progress = 0;
        if (bVar16) {
          switch(building->model) {
          case 0xd:
          case 0xe:
            frame_38c.local_35c = 0x200;
            frame_38c.local_360 = building->angle & 0x7ff;
            break;
          case 0xf:
          case 0x10:
            frame_38c.local_35c = 0x500;
            frame_38c.local_360 = building->angle - 0x200 & 0x7ff;
          }
          sVar2 = objs0_mem[(short)building->sprite].shapes
                  [(short)((int)((int)(short)building->angle +
                                ((int)(short)building->angle >> 0x1f & 0x1ffU)) >> 9)];
          frame_38c.local_340.y = ((short)shapes[sVar2].inside_y + (ushort)shapes[sVar2].origin_y * -4) * 0x40
                        + building->anchor_y;
          frame_38c.local_340.x = ((short)shapes[sVar2].inside_x + (ushort)shapes[sVar2].origin_x * -4) * 0x40
                        + building->anchor_x;
          frame_38c.local_340.height = 0;
          move_by_angle(&frame_38c.local_340,frame_38c.local_360,frame_38c.local_35c);
          frame_38c.local_358.x = frame_38c.local_340.x;
          frame_38c.local_358.y = frame_38c.local_340.y;
          frame_38c.local_358.height = 0;
        }
        else {
          local_396 = (&frame_38c.uStack_31c)[iVar14 * 4] & 0xfefe;
          frame_38c.local_358.x = (((&frame_38c.uStack_31c)[iVar14 * 4] & 0xfe) + 1) * 0x100;
          frame_38c.local_358.y = ((local_396 >> 8) + 1) * 0x100;
          iVar14 = calc_point_height(frame_38c.local_358.x,frame_38c.local_358.y);
          frame_38c.local_358.height = (short)iVar14;
        }
        frame_38c.local_388 = frame_38c.local_358.x;
        frame_38c.local_386 = frame_38c.local_358.y;
        clear_dock_ground_flag(building,(int)&frame_38c.local_388);
        ppVar11 = (T_person *)frame_38c.local_338[local_390];
        *(undefined4 *)creation_args_top = 1;
        *(undefined4 *)&creation_args_top->field_0x4 = 0;
        creation_args_top->unit_ptr = (T_object *)0x0;
        *(undefined4 *)&creation_args_top->field_0xc = 0;
        *(undefined4 *)&creation_args_top->field_0x10 = 0;
        creation_args_top = creation_args_top + 1;
        has_creation_args = 1;
        vehicle = (T_vehicle *)
                  create_object(4,unit_type_array_building[building->model].product,building->tribe,
                                &frame_38c.local_358);
        if (vehicle != (T_vehicle *)0x0) {
          if (building->workpiece != 0) {
            delete_object(object_by_id[(short)building->workpiece]);
            building->workpiece = 0;
          }
          move_object((T_object *)vehicle,&frame_38c.local_358);
          iVar14 = calc_point_height(vehicle->x,vehicle->y);
          vehicle->height = (short)iVar14;
          vehicle->flags4 = vehicle->flags4 & 0xfffffbff;
          vehicle->velocity_x = 0;
          vehicle->velocity_height = 0;
          vehicle->velocity_y = 0;
          if (bVar16) {
            vehicle->height =
                 vehicle->height + unit_type_array_building[building->model].platform_height;
          }
          sVar6 = coast_heading(&vehicle->x,vehicle->angle);
          uVar7 = sVar6 + 0x400U & 0x7ff;
          if ((vehicle->flags2 & 0x80) != 0) {
            vehicle->turn_x = uVar7;
          }
          vehicle->heading = uVar7;
          if ((vehicle->flags2 & 0x8000) != 0) {
            uVar7 = uVar7 + 0x400 & 0x7ff;
          }
          vehicle->angle = uVar7;
          uVar3 = vehicle->navigation_flags;
          vehicle->navigation_flags = uVar3 | 4;
          vehicle->navigation_flags = uVar3 | 0x8004;
          leave_building_slot((T_object *)building,(int)ppVar11);
          board_vehicle(ppVar11,vehicle);
          ppVar11->animation_turns = 0;
          move_passengers(vehicle);
          ppVar11->velocity_x = 0;
          ppVar11->velocity_height = 0;
          ppVar11->velocity_y = 0;
          if (bVar16) {
            frame_38c.local_350.y = frame_38c.local_358.y;
            frame_38c.local_350.x = frame_38c.local_358.x;
            frame_38c.local_350.height = frame_38c.local_358.height;
            uVar10 = game_state.random * 0x24a1 + 0x24df;
            uVar3 = uVar10 >> 0xd;
            game_state.random = uVar3 | uVar10 * 0x80000;
            frame_38c.local_380 = game_state.random;
            move_by_angle(&frame_38c.local_350,(ushort)uVar3 & 0x7ff,0xc00);
            PART(frame_38c.local_38c,0,2) = frame_38c.local_350.x;
            PART(frame_38c.local_38c,2,2) = frame_38c.local_350.y;
            find_vehicle_landing((T_object *)vehicle,&frame_38c.local_38c,&frame_38c.local_384,0);
          }
          else {
            cVar5 = find_vehicle_landing
                              ((T_object *)vehicle,(uint *)&vehicle->x,&frame_38c.local_384,(int)ppVar11);
            if (cVar5 == '\0') {
              frame_38c.local_350.y = frame_38c.local_358.y;
              frame_38c.local_350.x = frame_38c.local_358.x;
              frame_38c.local_350.height = frame_38c.local_358.height;
              move_by_angle(&frame_38c.local_350,building->angle,0xc00);
              PART(frame_38c.local_38c,0,2) = frame_38c.local_350.x;
              PART(frame_38c.local_38c,2,2) = frame_38c.local_350.y;
              find_boat_landing(vehicle,&frame_38c.local_38c,&frame_38c.local_384);
            }
          }
          uVar7 = allocate_person_order();
          if (uVar7 != 0) {
            frame_38c.local_370 = frame_38c.local_384;
            fill_order(uVar7,3,&frame_38c.local_370,0x20);
            clear_person_orders(ppVar11);
            attach_person_order(ppVar11,uVar7,ppVar11->order_cursor);
            ppVar11->flags2 = ppVar11->flags2 | 0x10;
          }
        }
        if (game_state.tribes[building->tribe].player_type == 1) {
          sVar2 = building->inside;
          while (sVar2 != 0) {
            ppVar11 = (T_person *)leave_building_slot((T_object *)building,0);
            if (ppVar11 != (T_person *)0x0) {
              clear_person_orders(ppVar11);
            }
            sVar2 = building->inside;
          }
        }
      }
    }
  }
  return;
}
