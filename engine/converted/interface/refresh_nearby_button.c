#include "panels.h"

// 004a16f0
/* The button is down while only people nearby are counted */
void refresh_nearby_button(T_button *button) { button->toggled = game_state.tribes[player_tribe].flags & 0x80; }
