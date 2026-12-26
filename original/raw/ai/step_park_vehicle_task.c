#include "../original.h"

// 004caac0
/* Task 19: bring a manned vehicle home and unload surplus drivers */

void step_park_vehicle_task(T_tribe *tribe,int task_index)

{
  T_computer_task *task;
  bool has_landing;
  char cVar2;
  byte bVar3;
  undefined2 uVar4;
  ushort uVar5;
  T_building *boat_house;
  undefined4 uVar7;
  uint uVar8;
  char *pcVar9;
  int *piVar10;
  int iVar11;
  T_object *vehicle;
  ushort *next_passenger;
  T_object *poVar14;
  uint number;
  T_object *passenger;
  T_object *driver;
  ushort cell;
  sbyte step_x;
  sbyte step_y;
  byte wanted;
  int count;
  ushort water_cell;
  ushort point [2];
  int cells [9];

  task = tribe->tasks + task_index;
  if ((task->flags & 2) != 0) {
    end_selection(tribe,(int)task);
    free_task(task);
    return;
  }
  switch(task->phase) {
  case 0:
    task->phase = 2;
  case 2:
    *(undefined2 *)&task->field_0x18 = 0;
    *(undefined2 *)&task->field_0x16 = 0;
    iVar11 = find_vehicle_to_park(tribe);
    if (iVar11 != 0) {
      *(undefined2 *)&task->field_0x16 = *(undefined2 *)(iVar11 + 0x24);
      task->phase = 3;
      return;
    }
    task->phase = 0xc;
    break;
  case 3:
    task->field_0x20 = 0;
    task->field_0x23 = 0;
    vehicle = (T_object *)0x0;
    if (((*(ushort *)&task->field_0x16 != 0) &&
        (poVar14 = object_by_id[*(ushort *)&task->field_0x16], (poVar14->flags2 & 1) == 0)) &&
       (poVar14->class != 0)) {
      vehicle = poVar14;
    }
    if (vehicle == (T_object *)0x0) {
      task->phase = 2;
      return;
    }
    if ((vehicle->model == 3) || (vehicle->model == 4)) {
      wanted = game_state.computer_attributes[tribe->index][0x26];
      iVar11 = count_idle_manned_vehicles(tribe,3,4);
      task->field_0x21 = 1;
      if (iVar11 <= (int)(uint)wanted) {
        task->field_0x21 = 0;
      }
      uVar7 = computer_base_cell(tribe);
      *(short *)&task->field_0x12 = (short)uVar7;
      vehicle_cells_around(cells,uVar7,3);
      piVar10 = cells;
      iVar11 = 0;
      do {
        if (*piVar10 != -1) break;
        piVar10 = piVar10 + 1;
        iVar11 = iVar11 + 1;
      } while (piVar10 < cells + 9);
      if (iVar11 == 9) {
        iVar11 = -1;
      }
      if (iVar11 != -1) {
        *(short *)&task->field_0x12 = (short)cells[iVar11];
      }
      cell = *(ushort *)&task->field_0x12;
      point[0] = (cell & 0xfe) << 8;
      point[1] = cell & 0xfe00;
      iVar11 = calc_squared_distance_toroidal((T_position *)point,(T_position *)&vehicle->x);
      if ((iVar11 < 0x1900001) &&
         is_vehicle_at_home(tribe,vehicle) != 0) {
        uVar8 = *(uint *)&vehicle->field_0x92 | 0x200;
        *(uint *)&vehicle->field_0x92 = uVar8;
        *(uint *)&vehicle->field_0x92 = 1 << (tribe->index + 3U & 0x1f) | uVar8;
        if (vehicle->field_0x9e != '\0') {
          task->phase = 8;
          return;
        }
        task->phase = 2;
        return;
      }
      task->phase = 4;
      return;
    }
    task->field_0x21 = 0;
    driver = (T_object *)0x0;
    if (((*(ushort *)&vehicle->field_0x7a != 0) &&
        (poVar14 = object_by_id[*(ushort *)&vehicle->field_0x7a], (poVar14->flags2 & 1) == 0)) &&
       (poVar14->class != 0)) {
      driver = poVar14;
    }
    if (driver == (T_object *)0x0) {
      task->phase = 2;
      return;
    }
    cVar2 = vehicle_boardable(vehicle);
    if (cVar2 == '\0') {
      uVar5 = computer_base_cell(tribe);
      iVar11 = find_route_to_cell(driver,uVar5);
      if (iVar11 != 0) {
        has_landing = false;
        if ((game_state.routes[iVar11].flags & 1) != 0) {
          number = (uint)game_state.routes[iVar11].point_count;
          uVar8 = number - 1;
          if (-1 < (int)uVar8) {
            pcVar9 = (char *)(iVar11 * 0x6d + 0x955c37 + uVar8 * 4);
            do {
              if (*pcVar9 != '\0') {
                if (number - uVar8 == 1) {
                  task->field_0x12 = game_state.routes[iVar11].points[uVar8].x;
                  bVar3 = game_state.routes[iVar11].points[uVar8].y;
                }
                else {
                  task->field_0x12 = game_state.routes[iVar11].points[uVar8 + 1].x;
                  bVar3 = game_state.routes[iVar11].points[uVar8 + 1].y;
                }
                task->field_0x13 = bVar3;
                has_landing = true;
                break;
              }
              pcVar9 = pcVar9 + -4;
              uVar8 = uVar8 - 1;
            } while (uVar8 < 0x80000000);
          }
        }
        if (!has_landing) {
          uVar8 = *(uint *)&vehicle->field_0x92 | 0x200;
          *(uint *)&vehicle->field_0x92 = uVar8;
          *(uint *)&vehicle->field_0x92 = 1 << (tribe->index + 3U & 0x1f) | uVar8;
          if (vehicle->field_0x9e != '\0') {
            task->phase = 8;
            task->field_0x23 = 1;
            return;
          }
          task->phase = 2;
          task->field_0x23 = 1;
          return;
        }
        wanted = game_state.computer_attributes[tribe->index][0x25];
        iVar11 = count_idle_manned_vehicles(tribe,1,2);
        if ((int)(uint)wanted < iVar11) {
          uVar4 = computer_base_cell(tribe);
          *(undefined2 *)&task->field_0x12 = uVar4;
          task->phase = 4;
          task->field_0x23 = 1;
          return;
        }
        iVar11 = find_water_near(*(undefined2 *)&task->field_0x12,&water_cell,2);
        if (iVar11 != 0) {
          *(ushort *)&task->field_0x1e = water_cell;
          task->field_0x20 = 1;
        }
        task->phase = 4;
        task->field_0x23 = 1;
        return;
      }
    }
    uVar4 = computer_base_cell(tribe);
    *(undefined2 *)&task->field_0x12 = uVar4;
    boat_house = tribe->buildings;
    if (boat_house != (T_building *)0x0) {
      while (boat_house->model != 0xd) {
        boat_house = (T_building *)boat_house->next_in_list;
        if (boat_house == (T_building *)0x0) {
          task->phase = 4;
          return;
        }
      }
      cell = CONCAT11(boat_house->anchor_y >> 8,boat_house->anchor_x >> 8) & 0xfefe;
      step_x = cell;
      switch((short)((int)((int)(short)boat_house->angle + ((int)(short)boat_house->angle >> 0x1f & 0x1ffU))
                    >> 9)) {
      case 0:
        step_x = 0;
        PART(cell,1,1) = PART(cell,1,1) + 6;
        step_y = 2;
        break;
      case 1:
        step_x = 2;
        PART(cell,0,1) = PART(cell,0,1) + 6;
        step_y = 0;
        break;
      case 2:
        step_x = 0;
        PART(cell,1,1) = PART(cell,1,1) - 6;
        step_y = -2;
        break;
      case 3:
        step_x = -2;
        PART(cell,0,1) = PART(cell,0,1) - 6;
        step_y = 2;
      }
      iVar11 = 0;
      *(ushort *)&task->field_0x12 = cell;
      do {
        PART(cell,0,1) = PART(cell,0,1) + step_x;
        PART(cell,1,1) = PART(cell,1,1) + step_y;
        if ((terrain_categories
             [(&game_state.cells[0].category)[((cell & 0xfe) * 2 | cell & 0xfe00) * 4] & 0xf].kind & 2)
            == 0) break;
        iVar11 = iVar11 + 1;
        *(ushort *)&task->field_0x12 = cell;
      } while (iVar11 < 2);
    }
    task->phase = 4;
    return;
  case 4:
    acquire_task_selection(tribe,(int)task,5);
    return;
  case 5:
    vehicle = (T_object *)0x0;
    if (((*(ushort *)&task->field_0x16 != 0) &&
        (poVar14 = object_by_id[*(ushort *)&task->field_0x16], (poVar14->flags2 & 1) == 0)) &&
       (poVar14->class != 0)) {
      vehicle = poVar14;
    }
    if (vehicle == (T_object *)0x0) {
      task->phase = 2;
      return;
    }
    poVar14 = (T_object *)0x0;
    if (((*(ushort *)&vehicle->field_0x7a != 0) &&
        (passenger = object_by_id[*(ushort *)&vehicle->field_0x7a], (passenger->flags2 & 1) == 0)) &&
       (passenger->class != 0)) {
      poVar14 = passenger;
    }
    if ((poVar14 != (T_object *)0x0) && ((person_state_types[poVar14->state].flags & 8) != 0)) {
      *(ushort *)&task->field_0x18 = poVar14->id;
      if ((poVar14->flags2 & 0x100000) == 0) {
        poVar14->field_0x7d = poVar14->state;
        empty_unit_function(poVar14);
        poVar14->state = 0xe;
        init_object_state(poVar14);
      }
      task->phase = 6;
      tribe->command_delay = 0x14;
      return;
    }
    *(uint *)&vehicle->field_0x92 =
         *(uint *)&vehicle->field_0x92 | 1 << (tribe->index + 3U & 0x1f);
    task->phase = 2;
    return;
  case 6:
    set_task_phase(tribe,task,7);
    return;
  case 7:
    if (task->field_0x20 != '\0') {
      stage_order(tribe,3,0,*(ushort *)&task->field_0x1e);
    }
    stage_order(tribe,3,0,*(ushort *)&task->field_0x12);
    if (task->field_0x21 != '\0') {
      uVar5 = computer_base_cell(tribe);
      stage_order(tribe,0x17,0,uVar5);
    }
    release_selection(tribe,(int)task);
    commit_person_orders(tribe,0xffffffff,0xffffffff,0xffffffff);
    release_people_in_state(tribe,0xe);
    vehicle = (T_object *)0x0;
    task->phase = 0xc;
    if (((*(ushort *)&task->field_0x16 != 0) &&
        (poVar14 = object_by_id[*(ushort *)&task->field_0x16], (poVar14->flags2 & 1) == 0)) &&
       (poVar14->class != 0)) {
      vehicle = poVar14;
    }
    if ((vehicle != (T_object *)0x0) && (task->field_0x23 != '\0')) {
      *(uint *)&vehicle->field_0x92 = *(uint *)&vehicle->field_0x92 | 0x200;
      return;
    }
    break;
  case 8:
    vehicle = (T_object *)0x0;
    if (((*(ushort *)&task->field_0x16 != 0) &&
        (poVar14 = object_by_id[*(ushort *)&task->field_0x16], (poVar14->flags2 & 1) == 0)) &&
       (poVar14->class != 0)) {
      vehicle = poVar14;
    }
    if (vehicle == (T_object *)0x0) {
      task->phase = 2;
      return;
    }
    if ((vehicle->model == 3) || (vehicle->model == 4)) {
      uVar8 = 3;
      number = 4;
      iVar11 = 0x26;
    }
    else {
      uVar8 = 1;
      number = 2;
      iVar11 = 0x25;
    }
    wanted = *(byte *)(tribe->index * 0x30 + 0x9607ea + iVar11);
    iVar11 = count_idle_manned_vehicles(tribe,uVar8,number);
    if (iVar11 <= (int)(uint)wanted) {
      task->phase = 2;
      return;
    }
    iVar11 = try_take_selection(tribe,(int)task);
    if (iVar11 != 0) {
      task->phase = 9;
      tribe->command_delay = 0x14;
      return;
    }
    break;
  case 9:
    vehicle = (T_object *)0x0;
    if (((*(ushort *)&task->field_0x16 != 0) &&
        (poVar14 = object_by_id[*(ushort *)&task->field_0x16], (poVar14->flags2 & 1) == 0)) &&
       (poVar14->class != 0)) {
      vehicle = poVar14;
    }
    if (vehicle == (T_object *)0x0) {
      task->phase = 2;
      return;
    }
    count = 0;
    if (0 < unit_type_array_vehicle[vehicle->model].seats) {
      next_passenger = (ushort *)&vehicle->field_0x7a;
      do {
        if (*next_passenger != 0) {
          poVar14 = object_by_id[*next_passenger];
          passenger = (T_object *)0x0;
          if (((poVar14->flags2 & 1) == 0) && (poVar14->class != 0)) {
            passenger = poVar14;
          }
          if ((passenger != (T_object *)0x0) && ((passenger->flags2 & 0x100000) == 0)) {
            passenger->field_0x7d = passenger->state;
            empty_unit_function(passenger);
            passenger->state = 0xe;
            init_object_state(passenger);
          }
        }
        next_passenger = next_passenger + 1;
        count = count + 1;
      } while (count < (int)unit_type_array_vehicle[vehicle->model].seats);
    }
    task->phase = 10;
    return;
  case 10:
    set_task_phase(tribe,task,0xb);
    return;
  case 0xb:
    uVar5 = computer_base_cell(tribe);
    stage_order(tribe,0x17,0,uVar5);
    release_selection(tribe,(int)task);
    commit_person_orders(tribe,0xffffffff,0xffffffff,0xffffffff);
    release_people_in_state(tribe,0xe);
    task->phase = 2;
    return;
  case 0xc:
    clear_vehicle_park_marks(tribe);
    end_selection(tribe,(int)task);
    free_task(task);
    return;
  }
  return;
}
