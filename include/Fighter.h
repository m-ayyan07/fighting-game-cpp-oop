#pragma once

#include <SFML/Graphics.hpp>
#include <array>
#include <string>

class Fighter {
public:
    Fighter(bool playerOne, int fighterId);

    void update(float dt);
    void draw(sf::RenderWindow& window);
    void takeHit(bool hitFromLeft);
    void reset();

    sf::FloatRect hitbox() const;
    sf::FloatRect attackHitbox() const;
    float x() const;
    bool isAttacking() const;
    bool isAlive() const;
    int health() const;
    void setOpponentX(float opponentX);

private:
    void loadAnimation(const std::string& assetName);
    void chooseIdle();

    bool m_playerOne = true;
    bool m_facingRight = true;
    bool m_attacking = false;
    bool m_hit = false;
    bool m_walking = false;
    bool m_grounded = true;
    int m_fighterId = 0;
    int m_health = 100;
    float m_x = 0.f;
    float m_y = 520.f;
    float m_velocityY = 0.f;
    float m_opponentX = 0.f;
    float m_animationTime = 0.f;
    float m_attackCooldown = 0.f;
    float m_hitTime = 0.f;
    float m_damageCooldown = 0.f;
    float m_jumpHold = 0.f;

    std::array<sf::Texture, 2> m_idleTextures;
    std::array<sf::Texture, 4> m_walkTextures;
    std::array<sf::Texture, 4> m_attackTextures;
    std::array<sf::Texture, 4> m_hitTextures;
    sf::Texture m_jumpTexture;
    sf::Sprite m_sprite;
};
