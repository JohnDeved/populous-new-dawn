#include "saves.h"

// 004c4560
/* Menu 14: a click on a place. Its name can be typed now, and the buttons OK and Cancel show */
void pick_place_to_save(T_save_list *list)
{
  menu_flags &= ~(LEFT_DOWN | RIGHT_DOWN);
  type_text(list->entries[list->chosen].name, 31, 0, name_typed);
  list->typed = list->chosen;
  item_of(SAVE_MENU, 1)->flags |= ABSENT;
  item_of(SAVE_MENU, 2)->flags &= ~(ABSENT | NOT_CHOSEN);
  item_of(SAVE_MENU, 3)->flags &= ~(ABSENT | NOT_CHOSEN);
}
