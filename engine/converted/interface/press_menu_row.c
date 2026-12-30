#include "menus.h"

// 0045b460
/* Enter or a click on a row, or a step of its value */
void press_menu_row(T_menu_row *row)
{
  T_menu_item *item = row->item;
  int forward = menu_key_pressed == ENTER || menu_key_pressed == NEXT;
  switch (row->kind) {
  case OPENS_MENU:
    if (menu_key_pressed == ENTER) open_menu(item->value);
    break;
  case BUTTON:
    if (menu_key_pressed == ENTER) run_row(item->value, item);
    break;
  case VALUE_BUTTON:
    run_row(item->choice, item);
    break;
  case CHOICE:  // `value` choices
    if (item->flags & GREY) break;
    if (forward) item->choice = item->choice + 1 >= item->value ? 0 : item->choice + 1;
    else item->choice = item->choice <= 0 ? item->value - 1 : item->choice - 1;
    run_row(item->changed, item);
    break;
  case ON_OFF:
    if (item->flags & GREY) break;
    item->value = !item->value;
    run_row(item->position, item);
  }
}
