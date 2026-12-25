#include "../original.h"

// 004ba9b0
/* Give all selected people order 6 for a new plan, or order 11 for a Guard Post, appended to an
   open chain of at most 8 */

void order_selected_to_site(T_tribe *tribe,char param_2,T_object *object,ushort param_4)

{
  T_person *person;
  ushort order_index;
  byte command;
  ushort local_6;
  ushort local_4;
  ushort local_2;

  if ((tribe->selected_count != 0) && ((char)tribe->guard_post_chain < '\b')) {
    order_index = 0;
    if (param_2 == '\0') {
      command = 6;
      local_4 = object->id;
      local_6 = CONCAT11((char)(object->y >> 8),(char)(object->x >> 8)) & 0xfefe;
      local_2 = local_6;
    }
    else {
      command = 0xb;
      local_4 = param_4;
      local_2 = 0x606;
    }
    for (person = tribe->people; person != (T_person *)0x0; person = (T_person *)person->next_in_list) {
      if ((person->selection_flags & 0x80) != 0) {
        if (tribe->guard_post_chain == 0) {
          clear_person_orders(person);
          person->flags2 = person->flags2 | 0x10;
          person->order_cursor = 0;
        }
        if (order_index == 0) {
          order_index = allocate_person_order();
          if ((order_index == 0) ||
             (fill_order(order_index,command,(uint *)&local_4,0), order_index == 0))
          goto LAB_004baa96;
        }
        attach_person_order(person,order_index,tribe->guard_post_chain);
      }
LAB_004baa96:
    }
    tribe->guard_post_chain = tribe->guard_post_chain + 1;
  }
  return;
}
