#include "../original.h"

// 004eadc0
/* WARNING: Removing unreachable block (ram,0x004eaed3) */
/* WARNING: Removing unreachable block (ram,0x004eb8be) */
/* At a waypoint, board or leave a vehicle, go to the next one or finish the route */

void advance_route(T_person *person)

{
  undefined2 *puVar1;
  T_object *poVar2;
  T_person *ppVar3;
  bool bVar4;
  bool bVar5;
  bool bVar6;
  bool bVar7;
  undefined2 uVar8;
  bool bVar9;
  T_route *prVar10;
  undefined4 uVar11;
  char cVar12;
  ushort uVar13;
  ushort uVar14;
  int iVar15;
  int iVar16;
  T_vehicle *vehicle;
  byte bVar17;
  short sVar18;
  ushort *puVar19;
  T_person *person_00;
  uint uVar20;
  int iVar21;
  T_object *poVar22;
  T_object *poVar23;
  int iVar24;
  bool bVar25;
  byte local_1f;
  char local_1e;
  char local_1d;
  struct __attribute__((packed)) { undefined4 local_1c; undefined4 local_18; undefined4 local_14; undefined4 local_10; int local_c; undefined2 local_8; short local_6; char tail[4]; } frame_1c;

  poVar23 = (T_object *)0x0;
  if (person->route == 0) {
    return;
  }
  local_1e = '\0';
  local_1f = 0;
  local_1d = '\0';
  bVar6 = false;
  bVar4 = false;
  bVar9 = false;
  bVar7 = false;
  if ((person->flags2 & 0x80000) != 0) {
    return;
  }
  if ((person->vehicle == 0) || (bVar5 = true, (person->flags4 & 0x2000000) != 0)) {
    bVar5 = false;
  }
  iVar15 = (int)person->route;
  iVar24 = (int)(char)person->route_step;
  iVar16 = iVar15 * 0x6d;
  frame_1c.local_c = iVar16 + 0x955c35;
  bVar25 = game_state.routes[iVar15].point_count == 0;
  if (bVar25) {
    prVar10 = game_state.routes + iVar15;
    PART(iVar21,0,1) = prVar10->from_x;
    PART(iVar21,1,1) = prVar10->from_y;
    PART(iVar21,2,1) = prVar10->from_in_vehicle;
    PART(iVar21,3,1) = prVar10->field_0x7;
  }
  else {
    iVar21 = *(int *)(frame_1c.local_c + iVar24 * 4);
  }
  uVar20 = (uint)game_state.routes[iVar15].point_count;
  PART(frame_1c.local_1c,2,1) = (char)((uint)iVar21 >> 0x10);
  if (iVar24 < (int)(uVar20 - 1)) {
    cVar12 = '\x02' - (PART(frame_1c.local_1c,2,1) == '\0');
    if (iVar24 + 1 < (int)uVar20) {
      local_1e = '\x02' - (*(char *)(iVar16 + 0x955c3b + iVar24 * 4) == '\0');
    }
    else if ((game_state.routes[iVar15].flags & 2) == 0) {
      local_1e = '\x02' - (*(char *)(iVar16 + 0x955c3b + iVar24 * 4) == '\0');
    }
    else {
      local_1e = '\x03';
    }
  }
  else {
    bVar7 = true;
    cVar12 = '\x03';
    if ((game_state.routes[iVar15].flags & 2) == 0) {
      cVar12 = '\x02' - (PART(frame_1c.local_1c,2,1) == '\0');
    }
  }
  frame_1c.local_1c = iVar21;
  if (!bVar5) {
    if (cVar12 != '\x01') {
      if (cVar12 == '\x02') {
        local_1d = '\x02';
      }
      else {
        if (cVar12 != '\x03') goto LAB_004eaf59;
        local_1d = '\x03';
      }
      goto LAB_004eaf51;
    }
    frame_1c.local_1c = 0xe0;
    if (local_1e == '\x02') {
      local_1f = 1;
      local_1d = '\x02';
      goto LAB_004eaf51;
    }
  }
  else {
    poVar23 = object_by_id[person->vehicle];
    if (cVar12 == '\x01') {
      bVar6 = true;
    }
    else {
      if ((cVar12 != '\x02') || (frame_1c.local_1c = 0xe0, local_1e == '\x02')) goto LAB_004eaf59;
      bVar4 = true;
    }
LAB_004eaf51:
    frame_1c.local_1c = 0x240;
  }
LAB_004eaf59:
  if (bVar25) {
    PART(uVar14,0,1) = game_state.routes[iVar15].from_x;
    PART(uVar14,1,1) = game_state.routes[iVar15].from_y;
    frame_1c.local_18 = uVar14 & 0xfffffffe;
    uVar14 = (ushort)frame_1c.local_18;
    bVar17 = (byte)(frame_1c.local_18 >> 8);
  }
  else {
    frame_1c.local_18 = *(ushort *)(frame_1c.local_c + ((uint)local_1f + iVar24) * 4) & 0xfffffffe;
    uVar14 = (ushort)frame_1c.local_18;
    bVar17 = (byte)(frame_1c.local_18 >> 8);
  }
  uVar14 = ((uVar14 & 0xff) + 1) * 0x100;
  uVar13 = ((bVar17 & 0xfe) + 1) * 0x100;
  frame_1c.local_14 = CONCAT22(uVar13,uVar14);
  if (poVar23 == (T_object *)0x0) {
    PART(frame_1c.local_18,0,2) = person->x;
    PART(frame_1c.local_18,2,2) = person->y;
  }
  else {
    PART(frame_1c.local_18,0,2) = poVar23->x;
    PART(frame_1c.local_18,2,2) = poVar23->y;
    uVar20 = *(uint *)&poVar23->field_0x92;
    *(uint *)&poVar23->field_0x92 = uVar20 & 0xfffffffe;
    *(uint *)&poVar23->field_0x92 = uVar20 & 0xfffffefe;
    uVar14 = (uVar14 & 0xfe00) + 0x100;
    uVar13 = (uVar13 & 0xfe00) + 0x100;
    frame_1c.local_14 = CONCAT22(uVar13,uVar14);
    if (bVar4) {
      uVar20 = (int)(short)frame_1c.local_18 - (int)(short)uVar14 >> 0x1f;
      iVar16 = ((int)(short)frame_1c.local_18 - (int)(short)uVar14 ^ uVar20) - uVar20;
      if (0x7fff < iVar16) {
        iVar16 = 0xffff - iVar16;
      }
      if (iVar16 < 0x281) {
        uVar20 = (int)(short)PART(frame_1c.local_18,2,2) - (int)(short)uVar13 >> 0x1f;
        iVar16 = ((int)(short)PART(frame_1c.local_18,2,2) - (int)(short)uVar13 ^ uVar20) - uVar20;
        if (0x7fff < iVar16) {
          iVar16 = 0xffff - iVar16;
        }
        if (iVar16 < 0x281) {
          poVar23->turn_x = uVar14;
          poVar23->turn_y = uVar13;
          uVar20 = *(uint *)&poVar23->field_0x92;
          *(uint *)&poVar23->field_0x92 = uVar20 | 1;
          if ((((uVar14 ^ (short)frame_1c.local_18) & 0xfe00) == 0) &&
             (((uVar13 ^ PART(frame_1c.local_18,2,2)) & 0xfe00) == 0)) {
            *(uint *)&poVar23->field_0x92 = uVar20 | 0x101;
          }
        }
      }
    }
  }
  uVar20 = (int)(short)frame_1c.local_18 - (int)(short)frame_1c.local_14 >> 0x1f;
  iVar16 = ((int)(short)frame_1c.local_18 - (int)(short)frame_1c.local_14 ^ uVar20) - uVar20;
  if (0x7fff < iVar16) {
    iVar16 = 0xffff - iVar16;
  }
  iVar21 = frame_1c.local_1c + 1;
  frame_1c.local_1c = iVar21;
  if (iVar21 <= iVar16) {
LAB_004eb8b4:
    if (!bVar5) {
      if (((person->counter & 0xf) == 0) &&
         (cVar12 = route_vehicle_available(person), cVar12 == '\0')) {
        person->flags2 = person->flags2 | 0x80000000;
        return;
      }
    }
    else if (((bVar4) && ((person->counter & 3) == 0)) &&
            (cVar12 = vehicle_can_float(poVar23,&frame_1c.local_14), cVar12 == '\0')) {
      if ((bVar7) && (cVar12 = find_boat_landing(poVar23,&frame_1c.local_14,&frame_1c.local_1c), cVar12 != '\0')) {
        person->goal_x = (ushort)frame_1c.local_1c;
        person->goal_y = PART(frame_1c.local_1c,2,2);
      }
      iVar16 = (int)unit_type_array_vehicle[poVar23->model].seats;
      if (0 < iVar16) {
        puVar19 = (ushort *)&poVar23->field_0x7a;
        do {
          poVar23 = (T_object *)0x0;
          if (((*puVar19 != 0) && (poVar22 = object_by_id[*puVar19], (poVar22->flags2 & 1) == 0)) &&
             (poVar22->class != 0)) {
            poVar23 = poVar22;
          }
          if (poVar23 != (T_object *)0x0) {
            poVar23->flags2 = poVar23->flags2 | 0x80000000;
          }
          puVar19 = puVar19 + 1;
          iVar16 = iVar16 + -1;
        } while (iVar16 != 0);
      }
    }
    return;
  }
  uVar20 = (int)(short)PART(frame_1c.local_18,2,2) - (int)(short)PART(frame_1c.local_14,2,2) >> 0x1f;
  iVar16 = ((int)(short)PART(frame_1c.local_18,2,2) - (int)(short)PART(frame_1c.local_14,2,2) ^ uVar20) - uVar20;
  if (0x7fff < iVar16) {
    iVar16 = 0xffff - iVar16;
  }
  if (iVar21 <= iVar16) goto LAB_004eb8b4;
  bVar4 = (int)(game_state.routes[iVar15].point_count - 1) <= (int)((uint)local_1f + iVar24);
  frame_1c.local_18 = CONCAT31(((B3 *)((uint8_t *)&(frame_1c.local_18) + 1))->v,bVar4);
  PART(frame_1c.local_1c,2,2) = (undefined2)((uint)iVar21 >> 0x10);
  if (local_1d != '\0') {
    PART(frame_1c.local_1c,0,2) = CONCAT11((char)((uint)frame_1c.local_14 >> 0x18),(char)((uint)frame_1c.local_14 >> 8));
    iVar16 = (((ushort)frame_1c.local_1c & 0xfe) * 2 | (ushort)frame_1c.local_1c & 0xfe00) * 4 + 0x8a03e4;
    if (local_1d == '\x02') {
      vehicle = (T_vehicle *)boarding_boat((T_object *)person,iVar16);
    }
    else {
      vehicle = (T_vehicle *)boarding_balloon((T_object *)person,iVar16);
    }
    if ((vehicle == (T_vehicle *)0x0) || (cVar12 = board_vehicle(person,vehicle), cVar12 == '\0')) {
      person->flags2 = person->flags2 | 0x80000000;
    }
    uVar20 = person->flags2;
    if ((uVar20 & 0x80000000) != 0) {
      return;
    }
    if ((char)frame_1c.local_18 == '\0') {
      bVar17 = person->route_step;
      person->route_step = bVar17 + 1;
      if (local_1f != 0) {
        person->route_step = bVar17 + 2;
      }
      PART(frame_1c.local_8,1,1) = game_state.routes[person->route].points[(char)person->route_step].y & 0xfe;
      person->waypoint_x =
           ((*(byte *)(person->route * 0x6d + 0x955c35 + (char)person->route_step * 4) & 0xfe) + 1)
           * 0x100;
      person->waypoint_y = (PART(frame_1c.local_8,1,1) + 1) * 0x100;
      uVar14 = person->waypoint_y;
      person->turn_x = person->waypoint_x;
      person->turn_y = uVar14;
      person->flags2 = uVar20 | 0x1000;
      person->flags2 = uVar20 & 0xffffff7f | 0x1000;
      return;
    }
    if ((local_1d != '\x03') &&
       ((*(char *)((int)&person->goal_x + 1) != PART(frame_1c.local_14,1,1) ||
        (*(char *)((int)&person->goal_y + 1) != PART(frame_1c.local_14,3,1))))) {
      person->flags2 = uVar20 | 0x80000000;
      return;
    }
    iVar16 = (int)person->route;
    if (iVar16 != 0) {
      person->route = 0;
      person->route_step = 0;
      sVar18 = game_state.routes[iVar16].references;
      if (((0 < sVar18) &&
          (sVar18 = sVar18 + -1, game_state.routes[iVar16].references = sVar18, sVar18 < 1)) &&
         (PART(game_state,755256,2) = PART(game_state,755256,2) + -1,
         (game_state.routes[iVar16].flags & 4) == 0)) {
        game_state.routes[iVar16].flags = 0;
      }
    }
    uVar14 = person->goal_y;
    person->waypoint_x = person->goal_x;
    person->waypoint_y = uVar14;
    return;
  }
  if (bVar6) {
    person->route_step = person->route_step + 1;
    puVar1 = (undefined2 *)(frame_1c.local_c + iVar24 * 4);
    if (local_1e == '\x01') {
      uVar8 = puVar1[2];
      frame_1c.local_1c = CONCAT22(PART(frame_1c.local_1c,2,2),uVar8);
      uVar11 = frame_1c.local_1c;
      PART(frame_1c.local_1c,0,1) = (byte)uVar8;
      ((B3 *)((uint8_t *)&(frame_1c.local_1c) + 1))->v = SUB43(uVar11,1);
      frame_1c.local_1c = CONCAT31(((B3 *)((uint8_t *)&(frame_1c.local_1c) + 1))->v,(byte)frame_1c.local_1c) & 0xfffffefe;
    }
    else {
      uVar8 = *puVar1;
      frame_1c.local_1c = CONCAT22(PART(frame_1c.local_1c,2,2),uVar8);
      uVar11 = frame_1c.local_1c;
      PART(frame_1c.local_1c,0,1) = (byte)uVar8;
      ((B3 *)((uint8_t *)&(frame_1c.local_1c) + 1))->v = SUB43(uVar11,1);
      frame_1c.local_1c = CONCAT31(((B3 *)((uint8_t *)&(frame_1c.local_1c) + 1))->v,(byte)frame_1c.local_1c) & 0xfffffefe;
    }
    frame_1c.local_8 = ((byte)frame_1c.local_1c + 1) * 0x100;
    frame_1c.local_6 = (PART(frame_1c.local_1c,1,1) + 1) * 0x100;
    frame_1c.local_10 = CONCAT22(frame_1c.local_6,frame_1c.local_8);
    cVar12 = standing_collision(&frame_1c.local_8,'\x01');
    if (cVar12 != '\0') {
      find_vehicle_exit(poVar23,(ushort *)&frame_1c.local_10);
    }
    person->waypoint_x = (undefined2)frame_1c.local_10;
    person->waypoint_y = PART(frame_1c.local_10,2,2);
    sVar18 = person->route;
    iVar16 = (int)unit_type_array_vehicle[poVar23->model].seats;
    if (0 < iVar16) {
      puVar19 = (ushort *)&poVar23->field_0x7a;
      do {
        poVar22 = (T_object *)0x0;
        if (((*puVar19 != 0) && (poVar2 = object_by_id[*puVar19], (poVar2->flags2 & 1) == 0)) &&
           (poVar2->class != 0)) {
          poVar22 = poVar2;
        }
        if ((poVar22 != (T_object *)0x0) && (poVar22->route == sVar18)) {
          poVar22->route_step = person->route_step;
          uVar14 = person->waypoint_y;
          poVar22->waypoint_x = person->waypoint_x;
          poVar22->waypoint_y = uVar14;
          uVar14 = person->waypoint_y;
          poVar22->turn_x = person->waypoint_x;
          poVar22->turn_y = uVar14;
          uVar20 = poVar22->flags2;
          poVar22->flags2 = uVar20 | 0x1000;
          poVar22->flags2 = uVar20 & 0xffffff7f | 0x1000;
        }
        puVar19 = puVar19 + 1;
        iVar16 = iVar16 + -1;
      } while (iVar16 != 0);
    }
    if ((person->flags2 & 0x8000000) != 0) {
      iVar16 = (int)unit_type_array_vehicle[poVar23->model].seats;
      if (iVar16 < 1) {
        return;
      }
      puVar19 = (ushort *)&poVar23->field_0x7a;
      do {
        person_00 = (T_person *)0x0;
        if (((*puVar19 != 0) &&
            (ppVar3 = (T_person *)object_by_id[*puVar19], (ppVar3->flags2 & 1) == 0)) &&
           (ppVar3->class != 0)) {
          person_00 = ppVar3;
        }
        if ((person_00 != (T_person *)0x0) && ((person_00->flags2 & 0x8000000) != 0)) {
          iVar15 = (int)person_00->route;
          if (iVar15 != 0) {
            person_00->route = 0;
            person_00->route_step = 0;
            sVar18 = game_state.routes[iVar15].references;
            if (((0 < sVar18) &&
                (sVar18 = sVar18 + -1, game_state.routes[iVar15].references = sVar18, sVar18 < 1))
               && (PART(game_state,755256,2) = PART(game_state,755256,2) + -1,
                  (game_state.routes[iVar15].flags & 4) == 0)) {
              game_state.routes[iVar15].flags = 0;
            }
          }
          clear_person_orders(person_00);
        }
        puVar19 = puVar19 + 1;
        iVar16 = iVar16 + -1;
      } while (iVar16 != 0);
      return;
    }
    do {
      frame_1c.local_1c = frame_1c.local_1c & 0xffffff00;
      iVar16 = (int)unit_type_array_vehicle[poVar23->model].seats;
      if (0 < iVar16) {
        puVar19 = (ushort *)&poVar23->field_0x7a;
        do {
          poVar22 = (T_object *)0x0;
          if (((*puVar19 != 0) && (poVar2 = object_by_id[*puVar19], (poVar2->flags2 & 1) == 0)) &&
             (poVar2->class != 0)) {
            poVar22 = poVar2;
          }
          if (poVar22 != (T_object *)0x0) {
            if (poVar22->route == person->route) {
              frame_1c.local_1c = CONCAT31(((B3 *)((uint8_t *)&(frame_1c.local_1c) + 1))->v,1);
              launch_vehicle_person(poVar23,poVar22,&frame_1c.local_10);
            }
            else {
              poVar22->flags2 = poVar22->flags2 | 0x80000000;
            }
          }
          puVar19 = puVar19 + 1;
          iVar16 = iVar16 + -1;
        } while (iVar16 != 0);
      }
    } while ((byte)frame_1c.local_1c != '\0');
    return;
  }
  if (bVar4) {
    if (poVar23 == (T_object *)0x0) {
LAB_004eb238:
      PART(frame_1c.local_1c,0,2) = CONCAT11((char)(person->goal_y >> 8),(char)(person->goal_x >> 8));
    }
    else {
      PART(frame_1c.local_18,0,1) = '\x01';
      cVar12 = vehicle_can_float(poVar23,&frame_1c.local_14);
      if (cVar12 == '\0') {
        PART(frame_1c.local_18,0,1) = '\0';
        if ((bVar7) && (cVar12 = find_boat_landing(poVar23,&frame_1c.local_14,&frame_1c.local_1c), cVar12 != '\0')) {
          person->goal_x = (ushort)frame_1c.local_1c;
          person->goal_y = PART(frame_1c.local_1c,2,2);
        }
        iVar16 = (int)unit_type_array_vehicle[poVar23->model].seats;
        if (0 < iVar16) {
          puVar19 = (ushort *)&poVar23->field_0x7a;
          do {
            poVar22 = (T_object *)0x0;
            if (((*puVar19 != 0) && (poVar2 = object_by_id[*puVar19], (poVar2->flags2 & 1) == 0)) &&
               (poVar2->class != 0)) {
              poVar22 = poVar2;
            }
            if (poVar22 != (T_object *)0x0) {
              poVar22->flags2 = poVar22->flags2 | 0x80000000;
            }
            puVar19 = puVar19 + 1;
            iVar16 = iVar16 + -1;
          } while (iVar16 != 0);
        }
      }
      if ((char)frame_1c.local_18 == '\0') goto LAB_004eb373;
      if (poVar23 == (T_object *)0x0) goto LAB_004eb238;
      bVar9 = true;
      PART(frame_1c.local_1c,0,2) =
           (ushort)*(undefined4 *)(frame_1c.local_c + -4 + (uint)game_state.routes[iVar15].point_count * 4);
    }
    PART(frame_1c.local_1c,0,2) = (ushort)frame_1c.local_1c & 0xfefe;
    if ((((byte)((uint)frame_1c.local_14 >> 8) & 0xfe) != (byte)frame_1c.local_1c) ||
       (PART(frame_1c.local_1c,1,1) != ((byte)((uint)frame_1c.local_14 >> 0x18) & 0xfe))) {
      person->flags2 = person->flags2 | 0x80000000;
      goto LAB_004eb373;
    }
    iVar16 = (int)person->route;
    if (iVar16 != 0) {
      person->route = 0;
      person->route_step = 0;
      sVar18 = game_state.routes[iVar16].references;
      if (((0 < sVar18) &&
          (sVar18 = sVar18 + -1, game_state.routes[iVar16].references = sVar18, sVar18 < 1)) &&
         (PART(game_state,755256,2) = PART(game_state,755256,2) + -1,
         (game_state.routes[iVar16].flags & 4) == 0)) {
        game_state.routes[iVar16].flags = 0;
      }
    }
    if (bVar9) {
      person->goal_x = (short)frame_1c.local_14;
      person->goal_y = PART(frame_1c.local_14,2,2);
    }
    else {
      PART(frame_1c.local_14,0,2) = person->goal_x;
      PART(frame_1c.local_14,2,2) = person->goal_y;
    }
    person->waypoint_x = (short)frame_1c.local_14;
    person->waypoint_y = (short)((uint)frame_1c.local_14 >> 0x10);
    uVar14 = person->waypoint_y;
    person->turn_x = person->waypoint_x;
    person->turn_y = uVar14;
  }
  else {
    bVar17 = person->route_step + 1;
    person->route_step = bVar17;
    frame_1c.local_1c = CONCAT11(game_state.routes[person->route].points[(char)bVar17].y,
                        *(undefined1 *)(person->route * 0x6d + 0x955c35 + (char)bVar17 * 4)) &
               0xfffffffe;
    uVar14 = (ushort)frame_1c.local_1c;
    PART(frame_1c.local_1c,1,1) = (byte)(frame_1c.local_1c >> 8) & 0xfe;
    person->waypoint_x = ((uVar14 & 0xff) + 1) * 0x100;
    person->waypoint_y = (PART(frame_1c.local_1c,1,1) + 1) * 0x100;
    uVar14 = person->waypoint_y;
    person->turn_x = person->waypoint_x;
    person->turn_y = uVar14;
  }
  uVar20 = person->flags2;
  person->flags2 = uVar20 | 0x1000;
  person->flags2 = uVar20 & 0xffffff7f | 0x1000;
LAB_004eb373:
  if (poVar23 == (T_object *)0x0) {
    return;
  }
  iVar16 = (int)unit_type_array_vehicle[poVar23->model].seats;
  if (iVar16 < 1) {
    return;
  }
  puVar19 = (ushort *)&poVar23->field_0x7a;
  do {
    poVar23 = (T_object *)0x0;
    if (((*puVar19 != 0) && (poVar22 = object_by_id[*puVar19], (poVar22->flags2 & 1) == 0)) &&
       (poVar22->class != 0)) {
      poVar23 = poVar22;
    }
    if (poVar23 != (T_object *)0x0) {
      if ((person->flags2 & 0x80000000) == 0) {
        if (person->route == 0) {
          iVar15 = (int)poVar23->route;
          if (iVar15 != 0) {
            poVar23->route = 0;
            poVar23->route_step = 0;
            sVar18 = game_state.routes[iVar15].references;
            if (((0 < sVar18) &&
                (sVar18 = sVar18 + -1, game_state.routes[iVar15].references = sVar18, sVar18 < 1))
               && (PART(game_state,755256,2) = PART(game_state,755256,2) + -1,
                  (game_state.routes[iVar15].flags & 4) == 0)) {
              game_state.routes[iVar15].flags = 0;
            }
          }
        }
        else if (poVar23->route == person->route) {
          poVar23->route_step = person->route_step;
          uVar14 = person->waypoint_y;
          poVar23->waypoint_x = person->waypoint_x;
          poVar23->waypoint_y = uVar14;
          uVar14 = person->waypoint_y;
          poVar23->turn_x = person->waypoint_x;
          poVar23->turn_y = uVar14;
          uVar20 = poVar23->flags2;
          poVar23->flags2 = uVar20 | 0x1000;
          poVar23->flags2 = uVar20 & 0xffffff7f | 0x1000;
        }
      }
      else {
        poVar23->flags2 = poVar23->flags2 | 0x80000000;
      }
    }
    puVar19 = puVar19 + 1;
    iVar16 = iVar16 + -1;
  } while (iVar16 != 0);
  return;
}
