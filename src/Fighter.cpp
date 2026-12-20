#include "Fighter.h"
#include <SFML/Window/Keyboard.hpp>
#include <algorithm>
#include <cmath>

Fighter::Fighter(bool playerOne, int fighterId)
    : m_playerOne(playerOne), m_fighterId(fighterId),
      m_x(playerOne ? 220.f : 960.f), m_sprite(m_idleTextures[0]) {
    const std::string name = fighterId == 0 ? "kratos" : "Sub_Zero";

    for (int i = 0; i < 2; ++i) {
        m_idleTextures[i].loadFromFile("assets/sprites/" + name + "_standing_" + std::to_string(i) + ".png");
    }
    for (int i = 0; i < 4; ++i) {
        m_walkTextures[i].loadFromFile("assets/sprites/" + name + "_walk_" + std::to_string(i) + ".png");
        m_attackTextures[i].loadFromFile("assets/sprites/" + name + "_attack_" + std::to_string(i) + ".png");
        m_hitTextures[i].loadFromFile("assets/sprites/" + name + "_get_hit_" + std::to_string(i) + ".png");
    }
    m_jumpTexture.loadFromFile("assets/sprites/" + name + "_jump_0.png");

    m_sprite.setTexture(m_idleTextures[playerOne ? 0 : 1]);
    m_sprite.setScale(sf::Vector2f(2.5f, 2.5f));
    m_sprite.setPosition(sf::Vector2f(m_x, m_y));
    m_facingRight = playerOne;
}

void Fighter::chooseIdle() {
    m_sprite.setTexture(m_idleTextures[m_facingRight ? 0 : 1]);
    m_sprite.setPosition(sf::Vector2f(m_x, m_y));
}

void Fighter::update(float dt) {
    m_animationTime += dt;
    m_attackCooldown -= dt;
    m_hitTime -= dt;
    m_damageCooldown -= dt;
    if (m_hitTime <= 0.f) m_hit = false;

    if (!m_grounded) {
        m_velocityY += 1500.f * dt;
        m_y += m_velocityY * dt;
        if (m_y >= 520.f) {
            m_y = 520.f;
            m_velocityY = 0.f;
            m_grounded = true;
        }
    }

    m_walking = false;
    if (m_hit || m_health <= 0) {
        m_sprite.setTexture(m_hitTextures[m_facingRight ? 2 : 3]);
    } else if (!m_attacking) {
        bool left = m_playerOne ? sf::Keyboard::isKeyPressed(sf::Keyboard::Key::A)
                                : sf::Keyboard::isKeyPressed(sf::Keyboard::Key::Left);
        bool right = m_playerOne ? sf::Keyboard::isKeyPressed(sf::Keyboard::Key::D)
                                 : sf::Keyboard::isKeyPressed(sf::Keyboard::Key::Right);

        if (left) {
            m_walking = true;
            m_facingRight = false;
            m_x -= 330.f * dt;
        }
        if (right) {
            m_walking = true;
            m_facingRight = true;
            m_x += 330.f * dt;
        }
        m_x = std::clamp(m_x, 80.f, 1120.f);

        bool jump = m_playerOne ? sf::Keyboard::isKeyPressed(sf::Keyboard::Key::W)
                                : sf::Keyboard::isKeyPressed(sf::Keyboard::Key::Up);
        if (jump && m_grounded) {
            m_grounded = false;
            m_velocityY = -650.f;
            m_sprite.setTexture(m_jumpTexture);
        } else if (m_walking) {
            int frame = (static_cast<int>(m_animationTime * 8.f) % 4);
            m_sprite.setTexture(m_walkTextures[m_facingRight ? frame : frame]);
        } else {
            int frame = (static_cast<int>(m_animationTime * 4.f) % 2);
            m_sprite.setTexture(m_idleTextures[m_facingRight ? frame : (1 - frame)]);
        }

        bool attack = m_playerOne ? sf::Keyboard::isKeyPressed(sf::Keyboard::Key::F)
                                  : sf::Keyboard::isKeyPressed(sf::Keyboard::Key::Slash);
        if (attack && m_attackCooldown <= 0.f) {
            m_attacking = true;
            m_attackCooldown = 0.55f;
            m_animationTime = 0.f;
        }
    }

    if (m_attacking) {
        int frame = static_cast<int>(m_animationTime / 0.12f);
        frame = std::clamp(frame, 0, 3);
        m_sprite.setTexture(m_attackTextures[m_facingRight ? frame : std::min(frame + 2, 3)]);
        if (m_animationTime >= 0.48f) m_attacking = false;
    }

    m_sprite.setPosition(sf::Vector2f(m_x, m_y));
}

void Fighter::takeHit(bool hitFromLeft) {
    if (m_damageCooldown > 0.f) return;
    m_health = std::max(0, m_health - 12);
    m_damageCooldown = 0.6f;
    m_hit = true;
    m_hitTime = 0.22f;
    m_x += hitFromLeft ? 18.f : -18.f;
}

void Fighter::reset() {
    m_health = 100;
    m_hit = false;
    m_attacking = false;
    m_grounded = true;
    m_y = 520.f;
    m_x = m_playerOne ? 220.f : 960.f;
    chooseIdle();
}

sf::FloatRect Fighter::hitbox() const {
    return m_sprite.getGlobalBounds();
}

sf::FloatRect Fighter::attackHitbox() const {
    sf::FloatRect bounds = hitbox();
    if (m_facingRight)
        return sf::FloatRect(sf::Vector2f(bounds.position.x + bounds.size.x * 0.65f, bounds.position.y),
                             sf::Vector2f(bounds.size.x * 0.65f, bounds.size.y));
    return sf::FloatRect(sf::Vector2f(bounds.position.x - bounds.size.x * 0.45f, bounds.position.y),
                         sf::Vector2f(bounds.size.x * 0.65f, bounds.size.y));
}

float Fighter::x() const { return m_x; }
bool Fighter::isAttacking() const { return m_attacking; }
bool Fighter::isAlive() const { return m_health > 0; }
int Fighter::health() const { return m_health; }
void Fighter::setOpponentX(float opponentX) { m_opponentX = opponentX; }

void Fighter::draw(sf::RenderWindow& window) { window.draw(m_sprite); }
