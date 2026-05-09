package com.example.expensemanager.model;

import jakarta.persistence.*;

@Entity
@Table(name = "expense_categories")
public class ExpenseCategory {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private String name;

    // Indica si es GASTO o INGRESO
    @ManyToOne
    @JoinColumn(name = "tipo_id", nullable = false)
    private Category tipo;

    public ExpenseCategory() {
    }

    public ExpenseCategory(String name, Category tipo) {
        this.name = name;
        this.tipo = tipo;
    }

    public Long getId() {
        return id;
    }

    public String getName() {
        return name;
    }

    public Category getTipo() {
        return tipo;
    }

    public void setId(Long id) {
        this.id = id;
    }

    public void setName(String name) {
        this.name = name;
    }

    public void setTipo(Category tipo) {
        this.tipo = tipo;
    }

    @Override
    public String toString() {
        return "ExpenseCategory{id=" + id + ", name=" + name + ", tipo=" + tipo.getName() + "}";
    }
}
