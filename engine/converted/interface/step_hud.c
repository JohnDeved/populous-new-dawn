#include "panels.h"

// How long a mouse button is down, and whether that began or ended just now
SMALL void follow_mouse_button(int down, int32_t *pressed, int32_t *frames, int32_t *released)
{
  *pressed = down && *frames == 0;
  *released = !down && *frames != 0;
  if (!down) *frames = 0;
  else if (*frames < 0x100) ++*frames;
}

SMALL int reacts(const T_button *button, const void *click)
{
  return click || button->closes_panel || button->opens_panel || button->kind == BUTTON_TAB;
}

// A repeating button acts from the frame after the 6th on. One that comes up in between does nothing: it is no short
// press any more for release_button. With improved gameplay it acts from the 6th on
SMALL void hold_button(T_button *button, int32_t *held, code *click)
{
  if (!reacts(button, click) || !button->enabled) return;
  if (button->kind == BUTTON_HOLD) {
    if (click) click(button);
  } else if (button->kind == BUTTON_REPEAT && *held > 0) {
    if (*held > 5 && click) click(button);
    else if (++*held == 6 && click && session_flags_2 & IMPROVED) click(button);
  }
}

SMALL int button_under_pointer(void)
{
  int on_panel = 0, found = 0;
  if (!(session_flags & HUD_HIDDEN))
    for (int place = 1; place < open_panel_end; place++) {
      const T_panel *panel = &panels[open_panels[place].panel];
      if (panel->phase == PANEL_OPEN && panel->visible && panel->draw && pointer_inside(&panel->x, &panel->width))
        on_panel = panel->index;
    }
  pointer_on_panel = on_panel != 0;
  for (int place = 1; place < open_panel_end; place++) {
    T_panel *panel = &panels[open_panels[place].panel];
    if (panel->refresh) ((code *)panel->refresh)(panel);
    EACH_BUTTON (button, panel) {
      refresh_button(button);
      if (pointer_on_button(button)) found = button->index;
      else if (button->panel == on_panel && buttons[found].panel != on_panel) found = 0;
    }
  }
  return found;
}

// 0044b130
/* Refresh every button, find the one under the pointer and run its clicks */
void step_hud(void)
{
  hud_button_under_pointer = 0;
  button_pressed_by_id = 0;
  if (button_to_press) {
    T_button *wanted = find_button(button_to_press);
    if (wanted) hud_button_under_pointer = wanted - buttons;
    button_pressed_by_id = wanted != 0;
    button_to_press = 0;
  } else {
    hud_pointer_part_x = (hud_pointer_x << 16) / (int16_t)screen_width;
    hud_pointer_part_y = (hud_pointer_y << 16) / (int16_t)screen_height;
    follow_mouse_button(hud_left_down, &left_pressed, &left_frames, &left_released);
    follow_mouse_button(hud_right_down, &right_pressed, &right_frames, &right_released);
    hud_button_under_pointer = button_under_pointer();
  }
  if (!hud_button_under_pointer) return;

  T_button *button = &buttons[hud_button_under_pointer];
  if (button->on_pointer) ((code *)button->on_pointer)(button);
  button->pointer_over = 1;
  pointer_on_panel = 1;
  button_tooltip(button);
  if (pointer_tool == 0x11) {  // asking for help
    if (left_pressed) toggle_encyclopaedia(1);
    return;
  }
  if (left_frames) hold_button(button, &button->left_held, button->on_left);
  else if (right_frames && button->kind != BUTTON_TAB) hold_button(button, &button->right_held, button->on_right);

  if (left_pressed || button_pressed_by_id) {
    if (reacts(button, button->on_left)) press_button(button, &button->left_held, button->on_left);
  } else if (right_pressed && reacts(button, button->on_right)) {
    press_button(button, &button->right_held, button->on_right);
  }
  if ((left_released && button->left_held) || button_pressed_by_id) {
    if (reacts(button, button->on_left)) release_button(button, &button->left_held, button->on_left);
  } else if (right_released && button->right_held && reacts(button, button->on_right)) {
    release_button(button, &button->right_held, button->on_right);
  }
}
