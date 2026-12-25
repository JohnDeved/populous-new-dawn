#include "../original.h"

// 004a74e0
/* Find the nearest tree or log around a point and start a route to it. */

T_object * __cdecl
search_timber_route(T_person *person,ushort *point,byte first_ring,byte last_ring,int kind)

{
  T_object *poVar1;
  bool bVar2;
  byte bVar3;
  char cVar4;
  short sVar5;
  int iVar6;
  T_object *poVar7;
  int iVar8;
  undefined2 local_24;
  undefined2 local_22;
  T_position local_20;
  int local_18;
  struct __attribute__((packed)) { byte local_14; undefined1 local_13; } frame_14;
  struct __attribute__((packed)) { undefined4 local_10; uint local_c; uint local_8; uint local_4; } frame_10;

  poVar7 = (T_object *)0x0;
  if (kind == 0) {
    iVar8 = 1;
    local_18 = 1;
  }
  else if (kind == 1) {
    local_18 = 1;
    iVar8 = 0;
  }
  else if (kind == 2) {
    local_18 = 0;
    iVar8 = 1;
  }
  else {
    iVar8 = CONCAT22(local_20.y,local_20.x);
  }
  bVar3 = start_cell_search('\x02',person->heading,first_ring,last_ring);
  frame_10.local_c = (uint)bVar3;
  if (frame_10.local_c != 0) {
    local_24 = CONCAT11((char)(point[1] >> 8),(char)(*point >> 8)) & 0xfefe;
    while (cVar4 = next_search_cell((byte)frame_10.local_c,&frame_10.local_8,&frame_10.local_4), cVar4 != '\0') {
      local_22 = CONCAT11((char)frame_10.local_4 * '\x02' + PART(local_24,1,1),
                          (char)frame_10.local_8 * '\x02' + (char)local_24);
      for (poVar1 = object_by_id
                    [(short)(&game_state.cells[0].first_object)
                            [((local_22 & 0xfe) * 2 | local_22 & 0xfe00) * 2]];
          poVar1 != (T_object *)0x0; poVar1 = object_by_id[poVar1->cell_next]) {
        if (poVar7 != (T_object *)0x0) goto LAB_004a770e;
        if (poVar1->class == 5) {
          bVar2 = false;
          iVar6 = local_18;
          if ((((unit_type_array_scenery[poVar1->model].flags & 0x10) != 0) ||
              (iVar6 = iVar8, (unit_type_array_scenery[poVar1->model].flags & 4) != 0)) &&
             (iVar6 != 0)) {
            bVar2 = true;
          }
          if (bVar2) {
            if ((person->vehicle == 0) || (bVar2 = true, (person->flags4 & 0x2000000) == 0)) {
              bVar2 = false;
            }
            poVar7 = poVar1;
            if (bVar2) {
              local_20.x = poVar1->x;
              local_20.y = poVar1->y;
              local_20.height = 0;
              iVar6 = calc_point_height(local_20.x,local_20.y);
              local_20.height = (short)iVar6;
              person_step_collision(person,&local_20);
            }
            else {
              PART(frame_10.local_10,0,1) = (undefined1)(person->x >> 8);
              PART(frame_10.local_10,1,1) = (undefined1)(person->y >> 8);
              frame_14.local_14 = (byte)(poVar1->x >> 8);
              frame_14.local_13 = (undefined1)(poVar1->y >> 8);
              correct_route_endpoints(person,&frame_10.local_10,&frame_14.local_14);
              sVar5 = build_person_route(person,(ushort *)&frame_10.local_10,&frame_14.local_14,0);
              if (sVar5 == 0) {
                person->flags4 = person->flags4 & 0xefffffff;
              }
            }
          }
        }
      }
      if (poVar7 != (T_object *)0x0) break;
    }
LAB_004a770e:
    end_cell_search((byte)frame_10.local_c);
  }
  return poVar7;
}
