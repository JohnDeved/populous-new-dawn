#include "panels.h"

SMALL void click_sound(const T_button *button)
{
  if (button->id >= 2 && button->id <= 10) play_sound(0, 0x60, 1);         // buildings
  else if (button->id >= 13 && button->id <= 33) play_sound(0, 0x73, 1);   // spells
  else if (button->click_sound == 1) play_sound(0, 0x6a, 1);
}

// 0044bf50
/* Press of a button: the click function runs here, by the button's kind. `held` is its left_held
   or right_held */
void press_button(T_button *button, int32_t *held, code *click)
{
  int left = held == &button->left_held, sound = 0;
  T_panel *panel = &panels[button->panel];
  if ((button->kind == BUTTON_TAB && !left) || !button->enabled) return;
  switch (button->kind) {
  case BUTTON_CLICK:
    if (click) click(button);
    sound = 1;
    *held = 1;
    break;
  case BUTTON_TAB:
    // Without braves the script that protects the player's people also keeps the buildings closed
    if (button->opens_panel == 3 && player_people_protected() && !game_state.tribes[player_tribe].people_by_model[2])
      return;
    if (button->toggled != 1) {
      if (click) click(button);
      EACH_BUTTON (tab, panel)
        if (tab->toggled && tab->kind == BUTTON_TAB) {
          tab->toggled = 0;
          if (tab->opens_panel) close_panel(tab->opens_panel);
          break;
        }
      button->toggled = 1;
      sound = 1;
    }
    *held = 1;
    break;
  case BUTTON_REPEAT:
  case BUTTON_TOGGLE:
  case 4:
  case 7:
  case BUTTON_HOLD:
    *held = 1;
  }
  if (left) {
    if (button->kind == BUTTON_TOGGLE && !button->toggled) {
      int place = button->opens_panel ? open_panel_place(button->opens_panel) : 0;
      if (place) close_child_panels(&panels[open_panels[place].panel]);
    } else if (button->opens_panel) {
      int opened = open_panel(button->opens_panel);
      if (opened) {
        panels[opened].opened_by = button->panel;
        EACH_BUTTON (other, &panels[opened]) refresh_button(other);
      }
      sound = 0;
    }
    if (button->closes_panel && button->kind != 7) panel->phase = PANEL_CLOSES;
  }
  if (sound) click_sound(button);
}
