#include "help.h"

enum { BACK, FORWARD, HOME, CLOSE, UP, DOWN, DRAG };  // window_button

SMALL void scroll(int by)
{
  help_scroll += by;
  if (help_scroll < 0) help_scroll = 0;
  if (by > 0 && help_scroll > help_scroll_end) help_scroll = help_scroll_end;
}

// 0045ea00
/* Links, buttons and scroll arrows */
void click_encyclopaedia(void)
{
  int link = pressed_help_link(&help_contents), topic;
  if (link == -1) link = pressed_help_link(&help_page);
  if (link != -1) {
    show_topic(link + FIRST_TOPIC);
    play_sound(0, 0x6a, 0x801);
    help_clicked = 1;
    return;
  }
  int button = window_button_under_pointer();
  if (button == -1) return;
  play_sound(0, 0x6a, 0x801);
  switch (button) {
  case BACK:
    keep_help_topic(&help_history, help_topic - FIRST_TOPIC);
    if ((topic = help_back(&help_history)) != -1) help_topic = topic + FIRST_TOPIC;
    break;
  case FORWARD:
    if ((topic = help_forward(&help_history)) != -1) help_topic = topic + FIRST_TOPIC;
    break;
  case HOME:
    show_topic(HOME_TOPIC);
    break;
  case CLOSE:
    toggle_encyclopaedia(-1);
    break;
  case UP: scroll(-7); return;
  case DOWN: scroll(7); return;
  case DRAG: help_drag_y = screen_coord_3_y; return;
  }
  help_clicked = 1;
}
