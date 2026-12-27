#include "menus.h"

enum { SLIDER_WIDTH = 308, HANDLE_WIDTH = 23, SLIDER_ROOM = SLIDER_WIDTH - HANDLE_WIDTH, SLIDER_STEP = 0x1000 };
enum { SCROLLS = 0x80 };  // menu_list.flags

// Pixels from the left end of a slider to the pointer. All sliders stand in the middle of the screen
SMALL int along_slider(void) { return menu_pointer_x - ((screen_width >> 1) - SLIDER_WIDTH / 2); }

SMALL void step_row(T_menu_row *row)
{
  T_menu_item *item = row->item;
  if (row->kind == PAGE) {
    run_row(item->heading_y, item);
  } else if (row->kind == LINE) {
    run_row(((T_menu_line *)item)->step, item);
  } else if (row->kind == SLIDER && slider_held == 1 && item->flags & HELD) {
    if (menu_flags & (LEFT_DOWN | RIGHT_DOWN)) {
      move_slider(item, (along_slider() - HANDLE_WIDTH / 2) * 0x10000 / SLIDER_ROOM);
    } else {
      slider_held = 0;
      item->flags &= ~HELD;
    }
  }
}

// An arrow goes on while the button is held
SMALL void click_list(T_menu_list *list)
{
  int last = list->first + list->shown;
  for (int i = list->first; i < last && i < list->count; i++)
    if (list->entries[i].pointed) {
      list->chosen = i;
      if (list->pick) ((code *)list->pick)(list, menu_flags & DOUBLE);
      menu_flags &= ~(LEFT_DOWN | RIGHT_DOWN);
    }
  if (!(list->flags & SCROLLS) || list->shown >= list->count) return;
  if (list->up_pointed) {
    if (list->first > 0) list->first--;
    list_up_frame = frame_counter;
  }
  if (list->down_pointed) {
    if (list->first + list->shown < list->count) list->first++;
    list_down_frame = frame_counter;
  }
  // The pointer has left the arrow
  if (frame_counter - list_up_frame == 1 || frame_counter - list_down_frame == 1)
    menu_flags &= ~(LEFT_DOWN | RIGHT_DOWN);
}

SMALL void click_row(T_menu_row *row)
{
  T_menu_item *item = row->item;
  if (row->kind == LIST) {
    click_list((T_menu_list *)item);
  } else if (row->kind == SLIDER) {
    if (item->handle_pointed) {
      item->flags |= HELD;
      slider_held = 1;
    } else if (item->pointed) {
      int handle = SLIDER_ROOM * item->position >> 16;
      int step = handle + HANDLE_WIDTH < along_slider() ? SLIDER_STEP : along_slider() < handle ? -SLIDER_STEP : 0;
      move_slider(item, item->position + step);
    }
  } else if (row->kind != PAGE && row->kind != HEADING && row->kind != LINE && row->kind != COLUMNS && item->pointed) {
    menu_key_pressed = menu_flags & LEFT_DOWN ? ENTER : PREVIOUS;
    menu_flags &= ~(LEFT_DOWN | RIGHT_DOWN);
    press_menu_row(row);
  }
}

// 0045ae30
/* Clicks and keys on the rows of a menu */
void step_menu(int number)
{
  EACH_ROW (row, number)
    if (!(row->item->flags & ABSENT)) step_row(row);
  if (menu_flags & MOUSE_MODE && menu_flags & (LEFT_DOWN | RIGHT_DOWN) && menu_pointer_on_row) {
    EACH_ROW (row, number) {
      if (!(menu_flags & (LEFT_DOWN | RIGHT_DOWN))) break;
      if (!(row->item->flags & ABSENT)) click_row(row);
    }
    return;
  }
  if (!menu_key_pressed) return;
  if (menus[number].list != -1) {
    T_menu_row *row = &menus[number].rows[menus[number].lists[menus[number].list]];
    T_menu_list *list = (T_menu_list *)row->item;
    if (!(list->flags & ABSENT) && row->kind == LIST && list->pick) ((code *)list->pick)(list, 1);
    return;
  }
  T_menu_row *row = &menus[number].rows[menus[number].chosen];
  if (row->item->flags & ABSENT) return;
  if (row->kind == SLIDER)
    move_slider(row->item, row->item->position + (menu_key_pressed == NEXT       ? SLIDER_STEP
                                                  : menu_key_pressed == PREVIOUS ? -SLIDER_STEP
                                                                                 : 0));
  else
    press_menu_row(row);
}
