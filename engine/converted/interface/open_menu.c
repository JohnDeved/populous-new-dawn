#include "menus.h"

// 0045a3c0
/* Show a menu and set up its items */
void open_menu(int number)
{
  menu = number;
  keep_typed_text();
  menu_flags &= ~(LEFT_DOWN | RIGHT_DOWN);
  DAT_005d7d78 = 0;
  EACH_ROW (row, number) {
    T_menu_item *item = row->item;
    switch (row->kind) {
    case PAGE: run_row(PART(*item, 4, 4), item); break;
    case LINE: run_row(((T_menu_line *)item)->step, item); break;
    case LIST: run_row(((T_menu_list *)item)->open, item); break;
    case VALUE_BUTTON: case SLIDER: run_row(item->texts, item); break;
    case CHOICE: run_row(item->position, item); break;
    case ON_OFF: run_row(item->choice, item); break;
    }
  }
}
