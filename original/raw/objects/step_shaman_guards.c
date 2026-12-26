#include "../original.h"

// 004f0460
/* Place followers that guard their Shaman (order 30) around her */

void step_shaman_guards(void)

{
  sbyte around_x [9] = {-2,0,2,2,2,0,-2,-2,0};
  sbyte around_y [9] = {2,2,2,0,-2,-2,-2,0,0};
  byte bVar2;
  T_person *person;
  T_person *guard;
  char blocked;
  ushort order_index;
  int iVar13;
  uint uVar14;
  short place;
  ushort angle;
  uint uVar17;
  int *cell_at;
  ushort cell;                // x and y as bytes
  ushort centre;
  uint point;                 // x and y
  int tribe;                  // address of the tribe
  int slowest;
  int tribe_index;
  T_building *building;
  uint order_cell;
  int in_enemy_building;
  int was_in_enemy_building;
  uint random;
  uint guard_point;
  int angle_step;
  int first_angle;
  T_position test_point;
  int cells [9];

  tribe_index = 0;
  tribe = 0x89d1c8;
  do {
    if ((*(char *)(tribe + 0xc20) != '\0') &&
       (person = *(T_person **)(tribe + 0x89d), person != (T_person *)0x0)) {
      slowest = 0xffffff;
      if (person->speed != 0) {
        person->disguise = person->disguise | 4;
      }
      bVar2 = person->disguise;
      person->disguise = bVar2 & 0xfe;
      was_in_enemy_building = (uint)(bVar2 & 1);
      if (*(short *)(tribe + 0x917) != 0) {
        if (*(char *)(tribe + 0x91b) == '\0') {
LAB_004f05a6:
          order_index = 0;
          PART(point,0,2) = person->x;
          PART(point,2,2) = person->y;
          in_enemy_building = 0;
          building = (T_building *)building_at_person((T_object *)person,'\0');
          if (building == (T_building *)0x0) {
            iVar13 = is_worshipping(person);
            if (iVar13 != 0) {
              iVar13 = 0;
              uVar17 = (uint)person->immediate_order;
              if ((uVar17 != 0) ||
                 (uVar17 = (uint)person->orders[person->order_cursor], uVar17 != 0)) {
                iVar13 = uVar17 * 10 + 0x938830;
              }
              worship_approach_point(object_by_id[*(ushort *)(iVar13 + 6)],(T_position *)&point);
            }
          }
          else {
            building_outside_point(building,(short *)&point);
            point =
                 CONCAT22((PART(point,2,2) & 0xfe00) + 0x100,
                          ((ushort)point & 0xfe00) + 0x100);
            if (building->tribe != tribe_index) {
              in_enemy_building = 1;
              person->disguise = person->disguise | 1;
            }
          }
          if ((was_in_enemy_building != 0) && (in_enemy_building == 0)) {
            for (guard = *(T_person **)(tribe + 0x881); guard != (T_person *)0x0;
                guard = (T_person *)guard->next_in_list) {
              if (((guard->immediate_order != 0) && (guard->orders[guard->order_cursor] != 0)) &&
                 (game_state.orders[guard->orders[guard->order_cursor]].command == 0x1e)) {
                remove_current_order(guard);
                guard->flags2 = guard->flags2 | 0x10;
                guard->flags3 = guard->flags3 & 0xfffffffe;
              }
            }
          }
          // the nine cells around that point, its own last
          PART(centre,0,1) = PART(point,1,1) & 0xfe;
          PART(centre,1,1) = PART(point,3,1) & 0xfe;
          for (iVar13 = 0; iVar13 < 9; iVar13 = iVar13 + 1) {
            PART(cell,0,1) = (byte)centre + around_x[iVar13];
            PART(cell,1,1) = PART(centre,1,1) + around_y[iVar13];
            cells[iVar13] = ((cell & 0xfe) * 2 | cell & 0xfe00) * 4 + 0x8a03e4;
          }
          if (person->speed == 0) {
            bVar2 = person->disguise;
            if ((bVar2 & 4) != 0) {
              iVar13 = 0;
              angle = 0;
              person->disguise = bVar2 & 0xfb;
              person->disguise = bVar2 & 0xf9;
              do {
                test_point.height = 0;
                test_point.x = (ushort)point;
                test_point.y = PART(point,2,2);
                move_by_angle(&test_point,angle,200);
                blocked = standing_collision(&test_point.x,'\0');
                if (blocked != '\0') {
                  person->disguise = person->disguise | 2;
                  break;
                }
                iVar13 = iVar13 + 1;
                angle = angle + 0x100 & 0x7ff;
              } while (iVar13 < 8);
            }
          }
          else {
            person->disguise = person->disguise & 0xfd;
          }
          if ((person->disguise & 2) != 0) {
            point =
                 CONCAT22((PART(point,2,2) & 0xfe00) + 0x100,((ushort)point & 0xfe00) + 0x100);
          }
          if ((person->speed == 0) || (building != (T_building *)0x0)) {
            *(ushort *)(tribe + 0x919) = *(short *)(tribe + 0x919) + 0x38U & 0x7ff
            ;
          }
          first_angle = (int)*(short *)(tribe + 0x919);
          cell_at = cells;
          // Original bug: divides by zero if the removal above took away the last guard.
          angle_step = (undefined4)(0x800 / (longlong)(int)*(short *)(tribe + 0x917));
          do {
            for (guard = (T_person *)object_by_id[*(short *)(*cell_at + 6)]; guard != (T_person *)0x0;
                guard = (T_person *)object_by_id[guard->cell_next]) {
              if (((guard->class == 1) && (guard->tribe == tribe_index)) &&
                 (iVar13 = has_active_order(guard,0x1e), iVar13 != 0)) {
                if (guard->speed < slowest) {
                  slowest = (int)guard->speed;
                }
                if ((in_enemy_building == 0) || ((person_types[guard->model].flags & 0x4000) != 0)) {
                  guard_point = point;
                  move_by_angle((T_position *)&guard_point,
                                (ushort)guard->guard_place * (short)angle_step +
                                (short)first_angle & 0x7ff,200);
                  set_direct_person_destination(guard,&guard_point);
                  guard->flags2 = guard->flags2 | 0x200000;
                }
                else if (order_index == 0) {
                  order_index = allocate_person_order();
                  if (order_index != 0) {
                    order_cell = CONCAT11((char)(person->y >> 8),(char)(person->x >> 8)) & 0xfefe;
                    fill_order(order_index,0x15,&order_cell,2);
                    if (order_index != 0) goto LAB_004f0ae2;
                  }
                }
                else {
LAB_004f0ae2:
                  guard->flags2 = guard->flags2 | 0x10;
                  attach_person_order(guard,order_index,-1);
                }
              }
            }
            cell_at = cell_at + 1;
          } while (cell_at < cells + 9);
          if (((person->speed == 0) || (slowest < 1)) || (0xfffffe < slowest)) goto LAB_004f0ba5;
          slowest = slowest - ((int)(slowest * 4 + (slowest * 4 >> 0x1f & 0x1fU)) >> 5);
          if (slowest < 0x10) {
            slowest = 0x10;
          }
        }
        else {
          *(undefined1 *)(tribe + 0x91b) = 0;
          place = 0;
          for (guard = *(T_person **)(tribe + 0x881); guard != (T_person *)0x0;
              guard = (T_person *)guard->next_in_list) {
            iVar13 = has_active_order(guard,0x1e);
            if (iVar13 != 0) {
              guard->guard_place = (byte)place;
              place = place + 1;
            }
          }
          *(short *)(tribe + 0x917) = place;
          if (place != 0) goto LAB_004f05a6;
          if (person->speed == 0) goto LAB_004f0ba5;
          uVar17 = (int)movement_types[person->physics].speed >> 2;
          if (uVar17 == 0) {
            uVar17 = 1;
          }
          uVar14 = game_state.random * 0x24a1 + 0x24df;
          random = uVar14 >> 0xd | uVar14 * 0x80000;
          PART(slowest,0,2) = movement_types[person->physics].speed + (short)(random % uVar17);
          game_state.random = random;
          person->speed = (short)slowest;
          if ((person->flags3 & 0x80000) == 0) goto LAB_004f0ba5;
          PART(slowest,0,2) = (short)slowest * 2;
        }
        person->speed = (short)slowest;
      }
    }
LAB_004f0ba5:
    tribe = tribe + 0xc65;
    tribe_index = tribe_index + 1;
    if (3 < tribe_index) {
      return;
    }
  } while( true );
}
