#include "../original.h"

// 004d6f90
/* State 17: walk to a standable cell near the anchor; a Preacher preaches instead. */

void initialize_walk_to_rest(T_person *person)

{
  ushort *puVar1;
  bool bVar2;
  char cVar3;
  byte bVar4;
  byte bVar5;
  char cVar6;
  ushort uVar7;
  uint uVar8;
  T_building *object;
  int iVar9;
  uint uVar10;
  char local_18;
  char cStack_17;
  struct __attribute__((packed)) { undefined4 uStack_14; undefined2 local_10; } frame_14;
  struct __attribute__((packed)) { uint local_c; uint local_8; uint local_4; } frame_c;

  if (person->vehicle == 0) {
    bVar2 = true;
    if ((((person_types[person->model].flags & 0x400) != 0) &&
        (uVar8 = (int)(short)person->anchor_x - (int)(short)person->x, uVar10 = (int)uVar8 >> 0x1f,
        (int)((uVar8 ^ uVar10) - uVar10) < 0x238)) &&
       (uVar8 = (int)(short)person->anchor_y - (int)(short)person->y, uVar10 = (int)uVar8 >> 0x1f,
       (int)((uVar8 ^ uVar10) - uVar10) < 0x238)) {
      cVar3 = standing_collision(&person->x,'\0');
      if (cVar3 == '\0') {
        bVar2 = false;
        person->speed = 0;
        set_person_animation_row(person,(person->cargo == 0) - 1U & 4);
        uVar7 = person->y;
        person->anchor_x = person->x;
        person->anchor_y = uVar7;
      }
    }
    if (bVar2) {
      bVar2 = false;
      puVar1 = &person->anchor_x;
      bVar5 = (byte)(*puVar1 >> 8);
      PART(frame_14.uStack_14,0,1) = bVar5 & 0xfe;
      bVar4 = (byte)(person->anchor_y >> 8);
      PART(frame_14.uStack_14,1,1) = bVar4 & 0xfe;
      uVar7 = CONCAT11(bVar4,bVar5) & 0xfefe;
      bVar5 = start_cell_search('\x02',0,0,0x20);
      frame_c.local_8 = (uint)bVar5;
      if (frame_c.local_8 != 0) {
        do {
          cVar3 = next_search_cell((byte)frame_c.local_8,&frame_c.local_c,&frame_c.local_4);
          if (cVar3 == '\0') break;
          local_18 = (char)uVar7;
          cStack_17 = (char)(uVar7 >> 8);
          cell_center(CONCAT13(PART(frame_14.uStack_14,1,1),
                               CONCAT12((byte)frame_14.uStack_14,
                                        CONCAT11((char)frame_c.local_4 * '\x02' + cStack_17,
                                                 (char)frame_c.local_c * '\x02' + local_18))),&frame_14.uStack_14);
          cVar3 = standing_collision((ushort *)&frame_14.uStack_14,'\0');
          if (cVar3 == '\0') {
            bVar2 = true;
          }
        } while (!bVar2);
        end_cell_search((byte)frame_c.local_8);
      }
      if (bVar2) {
        *puVar1 = CONCAT11(PART(frame_14.uStack_14,1,1),(byte)frame_14.uStack_14);
        person->anchor_y = PART(frame_14.uStack_14,2,2);
      }
      set_planned_person_destination(person,puVar1);
    }
    uVar8 = person->flags2;
    if ((uVar8 & 0x800000) == 0) {
      if (person->model == 4) {
        bVar5 = 0x11;
        uVar7 = allocate_person_order();
        if (uVar7 != 0) {
          PART(frame_c.local_c,0,2) = person->anchor_x;
          PART(frame_c.local_c,2,2) = person->anchor_y;
          if ((person->flags2 & 0x800000) != 0) {
            object = (T_building *)building_at_person((T_object *)person,'\x04');
            if (object != (T_building *)0x0) {
              bVar5 = 0x1f;
              building_inside_point(object,(short *)&frame_c.local_c);
            }
          }
          PART(frame_14.uStack_14,0,1) = (byte)frame_c.local_c;
          PART(frame_14.uStack_14,1,1) = (byte)(frame_c.local_c >> 8);
          PART(frame_14.uStack_14,2,2) = (ushort)(frame_c.local_c >> 0x10);
          fill_order(uVar7,bVar5,&frame_14.uStack_14,0);
          iVar9 = person_task_2(person);
          if (iVar9 == 0) {
            person->flags3 = person->flags3 | 1;
          }
          clear_person_orders(person);
          attach_person_order(person,uVar7,'\0');
          cancel_obstacle_steering((T_object *)person);
          if ((person->flags2 & 0x100000) == 0) {
            person->previous_state = person->state;
            bVar5 = default_person_state((T_object *)person);
            empty_unit_function(person);
            person->state = bVar5;
            init_object_state((T_object *)person);
            return;
          }
        }
      }
      else {
        cVar3 = '\0';
        if (((person->animation_turns == 0) && (((person->x ^ person->goal_x) & 0xfe00) == 0)) &&
           (cVar3 = '\0', ((person->goal_y ^ person->y) & 0xfe00) == 0)) {
          cVar3 = '\x13';
        }
        if (((uVar8 & 0x2004) != 0) || (((person->counter & 0xf) == 0 && ((uVar8 & 0x800) != 0)))) {
          PART(frame_14.uStack_14,2,2) = person->anchor_y;
          PART(frame_14.uStack_14,0,1) = (byte)person->anchor_x;
          PART(frame_14.uStack_14,1,1) = (byte)(person->anchor_x >> 8);
          frame_14.local_10 = 0;
          cVar6 = standing_collision((ushort *)&frame_14.uStack_14,'\0');
          if (cVar6 != '\0') {
            person->flags2 = person->flags2 | 0x10;
          }
        }
        if ((cVar3 != '\0') && ((person->flags2 & 0x100000) == 0)) {
          person->previous_state = person->state;
          empty_unit_function(person);
          person->state = 0x13;
          init_object_state((T_object *)person);
          return;
        }
      }
    }
    else if ((uVar8 & 0x100000) == 0) {
      person->previous_state = person->state;
      empty_unit_function(person);
      person->state = 0x15;
      init_object_state((T_object *)person);
      return;
    }
  }
  else if ((person->flags2 & 0x100000) == 0) {
    person->previous_state = person->state;
    empty_unit_function(person);
    person->state = 0x1e;
    init_object_state((T_object *)person);
  }
  return;
}
