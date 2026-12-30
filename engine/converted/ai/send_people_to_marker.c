#include "../original.h"

// 004f27c0
/* Script: everybody but the Shaman walks to a marker */

void send_people_to_marker(T_tribe *tribe,int param_2)

{
  T_person *person;
  ushort local_6;
  short place_4[2];

  local_6 = level_header.markers[param_2] & 0xfefe;
  place_4[0] = ((level_header.markers[param_2] & 0xfe) + 1) * 0x100;
  place_4[1] = ((local_6 >> 8) + 1) * 0x100;
  for (person = tribe->people; person != (T_person *)0x0; person = (T_person *)person->next_in_list) {
    if (person->model != 7) {
      order_walk_to(person,(uint *)place_4);
    }
  }
  return;
}
