// The control panel: which button the pointer is on, and what it does.
#include "records/panel.h"

#include "interface/interface.h"
#include "records/state.h"

constexpr i32 most_frames = 0x100;
constexpr i32 long_press = 6;       // frames until a button repeats
constexpr u8 asks_for_help = 0x11;  // `pointer_tool`

static void run(void *action, Button &button) { reinterpret_cast<void (*)(Button *)>(action)(&button); }

static void follow_mouse_button(bool is_down, i32 &pressed, i32 &frames, i32 &released) {
  pressed = is_down && frames == 0;
  released = !is_down && frames != 0;
  if (!is_down) frames = 0;
  else if (frames < most_frames) frames++;
}

static bool is_pointer_in(i32 x, i32 y, i32 width, i32 height) {
  return x <= hud_pointer_part_x && hud_pointer_part_x < x + width && y <= hud_pointer_part_y &&
         hud_pointer_part_y < y + height;
}

static bool is_pointer_on(const Button &button) {
  return !has(SessionFlag::no_panel) &&
         is_pointer_in(button.click_place[0], button.click_place[1], button.size[0], button.size[1]);
}

/** The highest open panel under the pointer, or 0. */
static i32 panel_under_pointer() {
  i32 found = 0;
  if (has(SessionFlag::no_panel)) return found;
  for (i32 place = 1; place < open_panel_end; place++) {
    const Panel &panel = panels[open_panels[place].panel];
    if (panel.phase == PanelPhase::open && panel.visible && panel.draw &&
        is_pointer_in(panel.x, panel.y, panel.width, panel.height))
      found = panel.index;
  }
  return found;
}

static void refresh(Button &button) {
  button.pointer_over = 0;
  if (!panels[button.panel].visible) return;
  if (button.refresh) run(button.refresh, button);
  if (!is_pointer_on(button)) button.left_held = button.right_held = 0;
}

/** Look at all buttons again. The answer is the one under the pointer, or 0. */
static i16 refresh_buttons() {
  const i32 on_panel = panel_under_pointer();
  pointer_on_panel = on_panel != 0;
  i16 found = 0;
  for (i32 place = 1; place < open_panel_end; place++) {
    Panel &panel = panels[open_panels[place].panel];
    if (panel.refresh) reinterpret_cast<void (*)(Panel *)>(panel.refresh)(&panel);
    for (i16 i = panel.first_button; i != 0; i = buttons[i].next) {
      Button &button = buttons[i];
      refresh(button);
      if (is_pointer_on(button)) found = button.index;
      // A button of a lower panel does not count through this one
      else if (button.panel == on_panel && buttons[found].panel != on_panel) found = 0;
    }
  }
  return found;
}

static bool reacts(const Button &button, const void *click) {
  return click || button.closes_panel || button.opens_panel || button.kind == ButtonKind::tab;
}

/**
 * While the mouse button is down. A button that repeats acts from the frame after the 6th on. One that comes up in
 * between does nothing in the original: for release_button that was no short press any more. With improved gameplay it
 * acts from the 6th on.
 */
static void hold(Button &button, i32 &held, void *click) {
  if (!reacts(button, click) || !button.enabled) return;
  if (button.kind == ButtonKind::works_while_down) {
    if (click) run(click, button);
  } else if (button.kind == ButtonKind::repeats && held > 0) {
    if (held >= long_press && click) run(click, button);
    else if (++held == long_press && click && has(SessionFlag2::improved)) run(click, button);
  }
}

// 0044b130
HOOKABLE void step_hud() {
  hud_button_under_pointer = 0;
  button_pressed_by_id = 0;
  if (button_to_press) {
    const Button *const wanted = find_button(button_to_press);
    if (wanted) hud_button_under_pointer = wanted - buttons;
    button_pressed_by_id = wanted != nullptr;
    button_to_press = 0;
  } else {
    hud_pointer_part_x = (hud_pointer_x << 16) / screen_width;
    hud_pointer_part_y = (hud_pointer_y << 16) / screen_height;
    follow_mouse_button(hud_left_down, left_pressed, left_frames, left_released);
    follow_mouse_button(hud_right_down, right_pressed, right_frames, right_released);
    hud_button_under_pointer = refresh_buttons();
  }
  if (!hud_button_under_pointer) return;

  Button &button = buttons[hud_button_under_pointer];
  if (button.on_pointer) run(button.on_pointer, button);
  button.pointer_over = 1;
  pointer_on_panel = 1;
  button_tooltip(&button);
  if (pointer_tool == asks_for_help) {
    if (left_pressed) toggle_encyclopaedia(1);
    return;
  }
  if (left_frames) hold(button, button.left_held, button.on_left);
  else if (right_frames && button.kind != ButtonKind::tab) hold(button, button.right_held, button.on_right);

  if (left_pressed || button_pressed_by_id) {
    if (reacts(button, button.on_left)) press_button(&button, &button.left_held, button.on_left);
  } else if (right_pressed && reacts(button, button.on_right)) {
    press_button(&button, &button.right_held, button.on_right);
  }
  if ((left_released && button.left_held) || button_pressed_by_id) {
    if (reacts(button, button.on_left)) release_button(&button, &button.left_held, button.on_left);
  } else if (right_released && button.right_held && reacts(button, button.on_right)) {
    release_button(&button, &button.right_held, button.on_right);
  }
}

static bool is_key_down(u8 key) { return keys_down[key] && !keys_up[key]; }
static bool is_shift_down() {
  constexpr u8 left_shift = 0x2a, right_shift = 0x36;
  return is_key_down(left_shift) || is_key_down(right_shift);
}

// 004a1010
/**
 * While only people nearby count, the original finds the Shaman far away only if she is the one shown last. At first,
 * and when she has come back to life, nothing happens. With improved gameplay it finds her, as if she were. With Shift
 * the clicks go round her and her ghosts, so there whoever was shown last stays.
 */
HOOKABLE void visit_follower(Button *button) {
  const i32 model = button->key;
  const Object *const shaman = tribe_of(player_tribe).shaman;
  if (model == i32(PersonModel::shaman) && shaman) {
    game_state.tribes[0].set(TribeFlag::went_to_shaman);
    ObjectId &last = people_shown_last[model][any_task];
    if (has(SessionFlag2::improved) && (last == ObjectId::none || !is_shift_down())) last = shaman->id;
  }
  focus_next_person(model, any_task, is_shift_down());
}
