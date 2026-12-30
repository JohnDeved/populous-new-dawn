#include "../original.h"

// 00496220
/* Builder task 4: walk to own people on the site and send them away. */

undefined1 step_builder_clear_people(T_person *person)

{
  uint *puVar1;
  sbyte sVar2;
  undefined2 uVar3;
  T_object *poVar4;
  undefined2 uVar5;
  T_person *person_00;
  bool bVar6;
  byte bVar7;
  char cVar8;
  ushort order_index;
  uint uVar9;
  uint uVar10;
  int *piVar11;
  ushort local_352;
  undefined2 local_350;
  undefined2 local_34e;
  char local_34c;
  char cStack_34b;
  ushort local_34a;
  struct __attribute__((packed)) { short local_348; ushort uStack_346; uint local_344; ushort * local_340; short local_33c; short local_33a; int local_338; int local_334; int local_330; uint local_32c; uint local_328; T_person * local_324; int local_320[200]; } frame_348;

  frame_348.local_340 = &person->order_cell;
  if ((person->flags2 & 0x40000000) != 0) {
    person->animation_mode = 4;
    *(byte *)&person->assignment = (byte)person->assignment | 0x10;
    person->flags2 = person->flags2 & 0xbfffffff;
  }
  switch(person->animation_mode) {
  case 4:
    if ((person->assignment & 0x10) != 0) {
      person->timer = 0xc;
    }
    cVar8 = step_person_wait(person);
    if (cVar8 == '\0') {
      return 0;
    }
LAB_004966ff:
    person->animation_mode = 0xe;
    break;
  case 5:
    if ((person->assignment & 0x10) != 0) {
      person->timer = 0x10;
    }
    if ((person->counter & 7) == 0) {
      uVar9 = game_state.random * 0x24a1 + 0x24df;
      game_state.random = uVar9 >> 0xd | uVar9 * 0x80000;
      frame_348.local_344 = game_state.random;
      release_route((T_object *)person);
      uVar9 = person->flags2;
      person->flags2 = uVar9 | 0x80;
      person->flags2 = uVar9 | 0x1080;
      person->turn_to_x = (ushort)frame_348.local_344 & 0x7ff;
    }
    cVar8 = step_person_wait(person);
    if (cVar8 == '\0') {
      return 0;
    }
    person->animation_mode = 0x10;
    break;
  default:
    goto sw_00496279_caseD_6;
  case 0xe:
    if ((person->counter & 7) != 0) {
      return 0;
    }
    poVar4 = object_by_id[person->work_target];
    footprint_cells(CONCAT22((short)((uint)&frame_348.local_338 >> 0x10),(ushort)(byte)poVar4->field_0x9b),
                    *(undefined2 *)&poVar4->field_0x68,frame_348.local_320,&frame_348.local_338);
    frame_348.local_334 = 0;
    bVar6 = false;
    sVar2 = poVar4->tribe;
    if (0 < frame_348.local_338) {
      piVar11 = frame_348.local_320;
      do {
        if (bVar6) goto LAB_00496407;
        for (frame_348.local_324 = (T_person *)object_by_id[*(short *)(*piVar11 + 6)];
            frame_348.local_324 != (T_person *)0x0; frame_348.local_324 = (T_person *)object_by_id[frame_348.local_324->cell_next]) {
          if (((frame_348.local_324->class == 1) && (frame_348.local_324->tribe == sVar2)) &&
             (((frame_348.local_324->state != 10 || ((frame_348.local_324->model == 4 && (frame_348.local_324->speed == 0)))) ||
              (cVar8 = is_guarding(frame_348.local_324), cVar8 != '\0')))) {
            bVar6 = true;
            break;
          }
        }
        piVar11 = piVar11 + 2;
        frame_348.local_334 = frame_348.local_334 + 1;
      } while (frame_348.local_334 < frame_348.local_338);
    }
    if (!bVar6) {
      return 2;
    }
LAB_00496407:
    uVar3 = frame_348.local_324->x;
    uVar5 = frame_348.local_324->y;
    (*(uint32_t *)&frame_348.local_348) = CONCAT22((uVar5 & 0xfe00) + 0x100,(uVar3 & 0xfe00) + 0x100);
    set_planned_person_destination(person,&frame_348.local_348);
    person->animation_mode = 0xf;
    break;
  case 0xf:
    cVar8 = walk_to_goal(person);
    if (cVar8 == '\0') {
      return 0;
    }
    person->animation_mode = 5;
    break;
  case 0x10:
    uVar9 = (int)(short)person->goal_x - (int)(short)person->x;
    uVar10 = (int)uVar9 >> 0x1f;
    if ((0x237 < (int)((uVar9 ^ uVar10) - uVar10)) ||
       (uVar9 = (int)(short)person->goal_y - (int)(short)person->y, uVar10 = (int)uVar9 >> 0x1f,
       bVar6 = true, 0x237 < (int)((uVar9 ^ uVar10) - uVar10))) {
      bVar6 = false;
    }
    if (!bVar6) goto LAB_004966ff;
    bVar7 = start_cell_search('\x02',person->heading,0,0x10);
    if (bVar7 != 0) {
      bVar6 = false;
      local_34a = CONCAT11((char)(person->y >> 8),(char)(person->x >> 8)) & 0xfefe;
      do {
        cVar8 = next_search_cell(bVar7,&frame_348.local_328,&frame_348.local_32c);
        if (cVar8 == '\0') goto LAB_0049655f;
        local_34c = (char)local_34a;
        cStack_34b = (char)(local_34a >> 8);
        local_350 = CONCAT11((char)frame_348.local_32c * '\x02' + cStack_34b,
                             (char)frame_348.local_328 * '\x02' + local_34c);
        uVar9 = (local_350 & 0xfe) * 2 | local_350 & 0xfe00;
      } while (((*(byte *)((int)&game_state.cells[0].flags + uVar9 * 4 + 1) & 4) != 0) ||
              (cVar8 = resting_cell_available((T_cell *)(&game_state.cells[0].flags + uVar9)),
              cVar8 == '\0'));
      bVar6 = true;
LAB_0049655f:
      end_cell_search(bVar7);
      if ((bVar6) && (order_index = allocate_person_order(), order_index != 0)) {
        local_352 = local_350 & 0xfefe;
        frame_348.local_33c = ((local_350 & 0xfe) + 1) * 0x100;
        frame_348.local_33a = ((local_352 >> 8) + 1) * 0x100;
        fill_order(order_index,3,(uint *)&frame_348.local_33c,0x20);
        local_34e = CONCAT11((char)(person->y >> 8),(char)(person->x >> 8));
        uVar9 = (local_34e & 0xfe) * 2 | local_34e & 0xfe00;
        puVar1 = &game_state.cells[0].flags + uVar9;
        *puVar1 = *puVar1 | 0x4000;
        frame_348.local_330 = (int)object_by_id[frame_348.local_340[3]]->tribe;
        for (person_00 = (T_person *)
                         object_by_id[(short)(&game_state.cells[0].first_object)[uVar9 * 2]];
            person_00 != (T_person *)0x0; person_00 = (T_person *)object_by_id[person_00->cell_next]) {
          if ((((person_00->class == 1) && (person_00->tribe == frame_348.local_330)) &&
              ((person_00->state != 10 ||
               (((person_00->model == 4 && (person_00->speed == 0)) ||
                (cVar8 = is_guarding(person_00), cVar8 != '\0')))))) &&
             ((person_00->flags2 & 0x1000000) == 0)) {
            clear_person_orders(person_00);
            attach_person_order(person_00,order_index,'\0');
            cancel_obstacle_steering((T_object *)person_00);
            if ((person_00->flags2 & 0x100000) == 0) {
              person_00->previous_state = person_00->state;
              if (((byte)game_state.game_flags & 2) == 0) {
                bVar7 = person_00->model;
LAB_004966c5:
                bVar7 = person_types[bVar7].default_state;
              }
              else {
                bVar7 = person_00->model;
                if (bVar7 != 7) goto LAB_004966c5;
                bVar7 = 0x27;
              }
              empty_unit_function(person_00);
              person_00->state = bVar7;
              init_object_state((T_object *)person_00);
            }
          }
        }
      }
    }
    person->animation_mode = 4;
  }
  *(byte *)&person->assignment = (byte)person->assignment | 0x10;
sw_00496279_caseD_6:
  return 0;
}
