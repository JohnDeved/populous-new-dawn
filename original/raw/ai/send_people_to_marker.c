#include "../original.h"

// 004f27c0
/* Script: everybody but the Shaman walks to a marker */

void send_people_to_marker(T_tribe *tribe,int param_2)

{
  T_person *person;
  ushort local_6;
  short local_4;
  short local_2;

  local_6 = level_header.markers[param_2] & 0xfefe;
  local_4 = ((level_header.markers[param_2] & 0xfe) + 1) * 0x100;
  local_2 = ((local_6 >> 8) + 1) * 0x100;
  for (person = tribe->people; person != (T_person *)0x0; person = (T_person *)person->next_in_list) {
    if (person->model != 7) {
      order_walk_to(person,(uint *)&local_4);
    }
  }
  return;
}
