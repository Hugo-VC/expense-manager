package com.example.expensemanager.config;

import com.example.expensemanager.model.Category;
import com.example.expensemanager.repository.CategoryRepository;
import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class DataInitializer {

    @Bean
    CommandLineRunner initCategories(CategoryRepository categoryRepository) {
        return args -> {
            if (categoryRepository.count() == 0) {
                categoryRepository.save(new Category("Gasto"));
                categoryRepository.save(new Category("Ingreso"));
                System.out.println("✅ Categorías iniciales creadas: Gasto e Ingreso");
            }
        };
    }
}
