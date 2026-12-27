#include "flights.h"

SMALL void turn_from(T_spell_flight *flight, const int16_t *from) { flight->heading = heading_to(from, flight->goal); }

// To the middle of the screen, growing and spinning
SMALL void fly_to_middle(T_spell_flight *flight)
{
  int frames = flight->frames;
  int speed = calc_distance_toroidal(&flight->x, flight->goal) * 180 / 256 / 5;
  if (frames > 4) speed = (11 - frames) * speed / 7;
  flight->speed = speed;
  if (flight->speed < 2) flight->speed = 2;
  if (frames < 9) flight->spin = (0x78e - flight->angle) / (9 - frames);
  else flight->spin -= 0x33;
  if (frames < 5) flight->size += (0x100 - flight->size) / (5 - frames);
  if (frames > 11) flight->next_step = 1;
}

// To the button. True: it goes on spinning
SMALL int fly_to_button(T_spell_flight *flight, int first, int length)
{
  int frames = flight->frames;
  if (first) {
    flight->spin -= 0x1c;
    flight->goal[0] = flight->target[0];
    flight->goal[1] = flight->target[1];
    turn_from(flight, flight->now);
  }
  if (frames < 6) flight->spin -= 0x22;
  else if (frames == 6) flight->spin /= 2;
  else flight->spin -= 0x16;
  flight->size -= 0x14;
  if (flight->size < 0x34) flight->size = 0x34;
  if (frames == 4) show_arrival(flight->target, 100);
  flight->speed = flight->speed * 0x30 / 32;
  if (flight->speed > 0x50) flight->speed = 0x50;
  int left = calc_distance_toroidal(flight->now, flight->goal);
  if (left <= flight->speed * 3) {
    show_panel();
    show_spells_tab();
    if (!arrival_light.active) start_arrival_light(flight->target[0], flight->target[1]);
    T_object *reward = session_flags & NETWORK ? 0 : waiting_reward(flight->reward);
    if (reward && REWARD_TIMER(reward) > 1) REWARD_TIMER(reward) = 1;
  }
  int spins = flight->speed <= left;
  if (!spins) {
    flight->speed = left;
    flight->angle = 0;
    flight->frames = length;
  }
  if (flight->frames >= length) {
    flight->next_step = 1;
    demo_panel_frames = 4;
    show_arrival(flight->target, 4);
  }
  return spins;
}

// 00484320
/* Fly to the spell button and set the reward's countdown to 1. True: it is over */
int step_spell_reward_flight(T_spell_flight *flight)
{
  int first = 0, spins = 0;
  if (flight->next_step) {
    first = 1;
    flight->next_step = 0;
    flight->frames = 0;
    if (++flight->step >= flight->steps) {
      level_flags_1 &= ~0x40000000;
      return 1;
    }
  }
  if (session_flags & PAUSED) return 0;
  const T_flight_step *step = &flight->plan[flight->step];
  switch (step->kind) {
  case 1:
    level_flags_1 |= 0x40000000;
    flight->now[0] = flight->x;
    flight->now[1] = flight->y;
    flight->goal[0] = middle_x();
    flight->goal[1] = middle_y();
    turn_from(flight, &flight->x);
    flight->speed = 0;
    flight->angle = 0;
    flight->spin = 0;
    flight->size = 0x34;
    flight->next_step = 1;
    break;
  case 3:
    fly_to_middle(flight);
    spins = 1;
    break;
  case 4:
    if (first) flight->speed = 2;
    flight->spin -= 0x2d;
    if (flight->frames >= step->frames) flight->next_step = 1;
    spins = 1;
    break;
  case 5:
    spins = fly_to_button(flight, first, step->frames);
  }
  if (step->kind != 1) move_by_angle((T_position *)flight->now, flight->heading, flight->speed);
  flight->frames++;
  if (spins) flight->angle = flight->angle + flight->spin & 0x7ff;
  return 0;
}
