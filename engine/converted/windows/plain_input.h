#pragma once
#include "../original.h"

extern void *plain_input_handlers[2];
extern uint8_t plain_key_down;
extern uint8_t key_repeat_wait;
extern uint32_t last_plain_key;
int plain_key(int key, int down);
int plain_mouse_button(int button, int down, int x, int y);
void read_plain_input(void);
