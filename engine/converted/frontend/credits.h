#pragma once
#include "../original.h"

typedef struct __attribute__((packed)) T_credit {
  uint16_t heading;  // text, 0 none
  uint16_t *name;    // 0 none
  struct T_credit *next;
} T_credit;

extern T_credit *credits;
extern int32_t credits_y;
extern uint32_t credits_time;
extern int32_t credits_loaded;
void load_credits(void);
/* The interface draws it, and lets the credits begin again when all have gone (004a96f0) */
void draw_credits_text(void);
