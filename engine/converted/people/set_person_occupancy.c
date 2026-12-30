#include "../original.h"

// 004d80e0
/* Person in a building: mode 0 hide or move to the tower socket, 1 back outside, 3 inside but
   visible (schools, workshops) */

void set_person_occupancy(T_person *person,char param_2)

{
  uint uVar1;
  short sVar2;
  T_building *building;
  T_object *poVar3;
  int iVar4;
  struct __attribute__((packed)) { T_position local_8; char tail[2]; } frame_8;

  switch(param_2) {
  case '\0':
  case '\x04':
    leave_vehicle(person,'\x01');
    if (param_2 != '\x04') {
      clear_person_orders(person);
    }
    uVar1 = person->flags2;
    person->flags4 = person->flags4 & 0xfffffeff;
    person->flags2 = uVar1 | 0x4000;
    person->flags2 = uVar1 | 0x804000;
    building = (T_building *)building_at_person((T_object *)person,'\x04');
    if (building != (T_building *)0x0) {
      sVar2 = building_socket_point(building,'\x01',&frame_8.local_8);
      person->support_height = sVar2;
      iVar4 = calc_point_height(frame_8.local_8.x,frame_8.local_8.y);
      frame_8.local_8.height = (short)iVar4;
      move_object((T_object *)person,&frame_8.local_8);
      return;
    }
    if (((person->model != 7) ||
        (poVar3 = building_at_person((T_object *)person,'\x13'), poVar3 == (T_object *)0x0)) &&
       (*(byte *)&person->render_flags = (byte)person->render_flags | 0x10,
       (person->flags2 & 0x20000) != 0)) {
      remove_object_from_cell((T_object *)person);
      return;
    }
    break;
  case '\x01':
    person->render_flags = person->render_flags & 0xffef;
    person->assignment = person->assignment & 0xfffb;
    person->flags4 = person->flags4 | 0x100;
    uVar1 = person->flags2;
    person->flags2 = uVar1 & 0xffffbfff;
    person->flags2 = uVar1 & 0xff7fbfff;
    if ((uVar1 & 0x20000) == 0) {
      insert_object_in_cell((T_object *)person,&person->x);
    }
    iVar4 = calc_point_height(person->x,person->y);
    person->height = (short)iVar4;
    person->velocity_x = 0;
    person->velocity_height = 0;
    person->velocity_y = 0;
    return;
  case '\x03':
    leave_vehicle(person,'\x01');
    person->flags2 = person->flags2 | 0x800000;
  }
  return;
}
